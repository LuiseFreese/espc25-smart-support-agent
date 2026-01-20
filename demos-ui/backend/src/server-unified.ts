import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { spawn } from 'child_process';
import fs from 'fs';
import ffmpeg from 'fluent-ffmpeg';
import os from 'os';

// Get __dirname first (needed for path.join below)
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Configure FFmpeg path (for Windows WinGet installation)
if (os.platform() === 'win32') {
  const userProfile = process.env.USERPROFILE || process.env.HOME;
  const ffmpegPath = path.join(userProfile!, 'AppData', 'Local', 'Microsoft', 'WinGet', 'Packages', 'Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe', 'ffmpeg-8.0.1-full_build', 'bin', 'ffmpeg.exe');
  if (fs.existsSync(ffmpegPath)) {
    ffmpeg.setFfmpegPath(ffmpegPath);
    console.log('✅ FFmpeg configured:', ffmpegPath);
  }
}

// Load environment variables from multiple .env files
const envPath = path.join(__dirname, '../.env');
dotenv.config({ path: envPath });
dotenv.config({ path: path.join(__dirname, '../../../demos/07-multi-agent-orchestration/.env') }); // Load Demo 07 .env

// Demo 06 imports
import { planQueries } from './queryPlanning.js';
import { runSearchFanout } from './searchFanout.js';
import { mergeResults } from './mergeResults.js';

// Voice search route
// import voiceSearchRouter from './routes/voiceSearch.js';

// Demo 07 imports (optional - works both locally and in cloud when demos are deployed)
let runMultiAgentOrchestrator: any = null;

// Async initialization for Demo 07 (fully optional - won't break if not present)
(async () => {
    try {
        // Use dynamic path construction to prevent TypeScript compile-time path validation
        const paths = [
            '../../../demos/07-multi-agent-orchestration/dist/index.js',
            '../demos/07-multi-agent-orchestration/dist/index.js'
        ];
        
        let demo07Module = null;
        for (const pathStr of paths) {
            try {
                // Dynamically construct import to bypass TypeScript validation
                demo07Module = await Function(`return import('${pathStr}')`)();
                break;
            } catch (e) {
                continue;
            }
        }
        
        if (!demo07Module) {
            throw new Error('Demo 07 not found in any path');
        }
        
        runMultiAgentOrchestrator = demo07Module.runMultiAgentOrchestrator;
        console.log('✅ Demo 07 multi-agent orchestration loaded');
    } catch (error) {
        console.log('⚠️  Demo 07 not available (this is normal for voice-only deployment):', error instanceof Error ? error.message : String(error));
    }
})();

// Simple rate limiter to prevent quota exhaustion
const requestTimestamps: number[] = [];
const RATE_LIMIT_WINDOW_MS = 60000; // 1 minute
const MAX_REQUESTS_PER_MINUTE = 3; // Conservative: Demo 06 makes 2+ OpenAI calls per request

function checkRateLimit(): boolean {
    const now = Date.now();
    // Remove timestamps older than 1 minute
    while (requestTimestamps.length > 0 && requestTimestamps[0] < now - RATE_LIMIT_WINDOW_MS) {
        requestTimestamps.shift();
    }
    // Check if under limit
    if (requestTimestamps.length >= MAX_REQUESTS_PER_MINUTE) {
        return false; // Rate limit exceeded
    }
    requestTimestamps.push(now);
    return true; // OK to proceed
}

const app = express();
const PORT = process.env.PORT || 3000;

// Configure multer for audio file uploads (for voice search)
const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('audio/')) {
      cb(null, true);
    } else {
      cb(new Error('Only audio files are allowed'));
    }
  },
});

// Configure multer for image uploads (memory storage)
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 20 * 1024 * 1024, // 20MB max
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Only PNG and JPEG images are allowed'));
        }
    },
});

app.use(cors());
app.use(express.json());

// Test voice endpoint
app.get('/api/voice-test', (req, res) => {
  console.log('Voice test endpoint called!');
  res.json({
    message: 'Voice router is working!',
    speechKeyAvailable: !!process.env.AZURE_SPEECH_KEY,
    speechRegion: process.env.AZURE_SPEECH_REGION || 'swedencentral',
    timestamp: new Date().toISOString()
  });
});

// Voice search endpoint (inline to avoid import issues)
app.post('/api/voice-search', audioUpload.single('audio'), async (req, res) => {
  console.log('🎤 Voice search request received');
  console.log('   File:', req.file ? `${req.file.originalname} (${req.file.size} bytes)` : 'NO FILE');
  console.log('   Speech Key Available:', !!process.env.AZURE_SPEECH_KEY);

  try {
    if (!req.file) {
      console.log('❌ No audio file provided');
      return res.status(400).json({ error: 'No audio file provided' });
    }

    if (!process.env.AZURE_SPEECH_KEY) {
      console.log('❌ Azure Speech service not configured');
      return res.status(500).json({ error: 'Azure Speech service not configured' });
    }

    // Step 1: Convert WebM to WAV format and transcribe
    let transcription: string;
    try {
      console.log('🔄 Converting audio and transcribing...');
      const speechSDK = await import('microsoft-cognitiveservices-speech-sdk');
      transcription = await convertAndTranscribe(req.file.buffer, speechSDK);
      console.log('✅ Transcribed:', transcription);

      if (!transcription) {
        return res.status(400).json({ error: 'Could not transcribe audio' });
      }
    } catch (error) {
      console.error('❌ STT Error:', error);
      return res.status(500).json({ error: 'Speech recognition failed: ' + (error as Error).message });
    }

    // Step 2: Search knowledge base directly using Azure AI Search
    let ragResponse: any = {};
    try {
      console.log('🔍 Searching knowledge base...');
      
      // Use Azure AI Search directly (more reliable than external RAG function)
      const { AzureOpenAI } = await import('openai');
      const { SearchClient, AzureKeyCredential } = await import('@azure/search-documents');

      // Initialize clients
      const searchClient = new SearchClient(
        process.env.AZURE_AI_SEARCH_ENDPOINT!,
        process.env.AZURE_AI_SEARCH_INDEX || 'kb-support',
        new AzureKeyCredential(process.env.AZURE_AI_SEARCH_API_KEY!)
      );

      // Initialize Azure OpenAI client (single client, specify deployment per API call)
      const openai = new AzureOpenAI({
        endpoint: process.env.AZURE_OPENAI_ENDPOINT,
        apiKey: process.env.AZURE_OPENAI_API_KEY,
        apiVersion: '2024-08-01-preview'
      });

      // Generate embedding for the question using embedding deployment
      const embeddingResponse = await openai.embeddings.create({
        input: transcription,
        model: 'text-embedding-3-large'  // This is the deployment name
      });
      const questionEmbedding = embeddingResponse.data[0].embedding;

      // Hybrid search (vector + semantic)
      const searchResults = await searchClient.search(transcription, {
        vectorSearchOptions: {
          queries: [{
            kind: 'vector',
            vector: questionEmbedding,
            kNearestNeighborsCount: 50,
            fields: ['contentVector']
          }]
        },
        queryType: 'semantic',
        semanticSearchOptions: {
          configurationName: 'semantic-config'
        },
        top: 3,
        select: ['content', 'title']  // Only select fields that exist in the index
      });

      // Collect results
      const results: any[] = [];
      for await (const result of searchResults.results) {
        const doc: any = result.document;
        results.push({
          content: doc.content,
          title: doc.title,
          score: result.rerankerScore || result.score
        });
      }

      if (results.length === 0) {
        ragResponse = {
          answer: `I heard you ask: "${transcription}". Unfortunately, I couldn't find relevant information in the knowledge base. Please contact support directly.`,
          confidence: 0.2,
          sources: [],
          passages: []
        };
      } else {
        // Generate answer using top results
        const context = results.map(r => r.content).join('\n\n');
        const chatResponse = await openai.chat.completions.create({
          model: process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-5-1-chat',  // This is the chat deployment name
          messages: [
            {
              role: 'system',
              content: 'You are a helpful IT support assistant. Answer based on the provided context. Be concise and helpful.'
            },
            {
              role: 'user',
              content: `Context:\n${context}\n\nQuestion: ${transcription}\n\nProvide a clear, helpful answer based on the context above.`
            }
          ],
          max_completion_tokens: 300
        });

        const topScore = results[0]?.score || 0;
        const confidence = topScore >= 3.0 ? 0.95 : topScore >= 2.5 ? 0.85 : topScore >= 2.0 ? 0.75 : 0.60;

        ragResponse = {
          answer: chatResponse.choices[0].message.content,
          confidence,
          sources: results.map(r => r.title),
          passages: results.map(r => ({
            title: r.title,
            content: r.content.substring(0, 500)
          }))
        };
      }

      console.log('✅ Knowledge base search complete');
      console.log('📊 Response:', JSON.stringify({
        answer: ragResponse.answer?.substring(0, 100) + '...',
        confidence: ragResponse.confidence,
        sources: ragResponse.sources,
        passageCount: ragResponse.passages?.length
      }, null, 2));
    } catch (error) {
      console.error('❌ Search Error:', error);
      ragResponse = {
        answer: `I heard you say: "${transcription}". However, I'm having trouble accessing the knowledge base right now. Please contact support directly.`,
        confidence: 0.3,
        sources: [],
        passages: []
      };
    }

    // Step 3: Synthesize speech from answer
    let audioUrl: string | undefined;
    try {
      if (ragResponse.answer) {
        console.log('🔊 Synthesizing speech from answer...');
        const speechSDK = await import('microsoft-cognitiveservices-speech-sdk');
        const audioPath = await synthesizeSpeech(ragResponse.answer, speechSDK);
        audioUrl = `/audio/${path.basename(audioPath)}`;
        console.log('✅ Audio synthesized:', audioUrl);
      }
    } catch (ttsError) {
      console.error('❌ TTS Error:', ttsError);
      // Continue without audio if TTS fails
    }

    // Step 4: Return response with audio
    const responseData = {
      transcription,
      answer: ragResponse.answer || 'No answer found',
      confidence: ragResponse.confidence || 0.5,
      sources: ragResponse.sources,
      passages: ragResponse.passages,
      audioUrl
    };
    console.log('📤 Sending response to frontend');
    res.json(responseData);

  } catch (error) {
    console.error('❌ Voice search error:', error);
    res.status(500).json({ error: 'Voice search processing failed: ' + (error as Error).message });
  }
});

// Helper: Convert WebM to WAV and transcribe (combined to use file-based recognition)
async function convertAndTranscribe(webmBuffer: Buffer, speechSDK: any): Promise<string> {
  return new Promise((resolve, reject) => {
    const tempWebmPath = path.join(__dirname, `temp-${Date.now()}.webm`);
    const tempWavPath = path.join(__dirname, `temp-${Date.now()}.wav`);

    // Write WebM to temp file
    fs.writeFileSync(tempWebmPath, webmBuffer);

    ffmpeg(tempWebmPath)
      .toFormat('wav')
      .audioFrequency(16000) // Azure Speech requires 16kHz
      .audioChannels(1)      // Mono
      .audioCodec('pcm_s16le') // PCM 16-bit signed little-endian
      .outputOptions([
        '-ar 16000',  // Sample rate
        '-ac 1',      // Mono
        '-acodec pcm_s16le'  // PCM codec
      ])
      .on('end', async () => {
        try {
          console.log('📁 WAV file created:', tempWavPath);
          const stats = fs.statSync(tempWavPath);
          console.log('📊 WAV file size:', stats.size, 'bytes');

          // Use file-based recognition with proper format
          const speechConfig = speechSDK.SpeechConfig.fromSubscription(
            process.env.AZURE_SPEECH_KEY!,
            process.env.AZURE_SPEECH_REGION || 'swedencentral'
          );
          speechConfig.speechRecognitionLanguage = 'en-US';

          // Add detailed audio logging
          const format = speechSDK.AudioStreamFormat.getWaveFormatPCM(16000, 16, 1);
          console.log('🎵 Audio format:', '16kHz, 16-bit, mono PCM');

          const audioConfig = speechSDK.AudioConfig.fromWavFileInput(fs.readFileSync(tempWavPath));
          const recognizer = new speechSDK.SpeechRecognizer(speechConfig, audioConfig);

          recognizer.recognizeOnceAsync(
            (result: any) => {
              recognizer.close();

              console.log('🎯 Speech result reason:', result.reason);
              console.log('🎯 Speech result reason name:', speechSDK.ResultReason[result.reason]);
              console.log('🎯 Speech recognition text:', result.text);
              console.log('🎯 Result details:', JSON.stringify(result, null, 2));

              // Cleanup temp files
              if (fs.existsSync(tempWebmPath)) fs.unlinkSync(tempWebmPath);
              if (fs.existsSync(tempWavPath)) fs.unlinkSync(tempWavPath);

              if (result.reason === speechSDK.ResultReason.RecognizedSpeech && result.text) {
                resolve(result.text.trim());
              } else if (result.reason === speechSDK.ResultReason.NoMatch) {
                console.log('❌ NoMatch details:', result.properties);
                reject(new Error('No speech could be recognized. The audio may be too quiet or contain no speech.'));
              } else {
                reject(new Error(`Speech recognition failed with reason: ${speechSDK.ResultReason[result.reason]}`));
              }
            },
            (error: any) => {
              recognizer.close();

              // Cleanup on error
              if (fs.existsSync(tempWebmPath)) fs.unlinkSync(tempWebmPath);
              if (fs.existsSync(tempWavPath)) fs.unlinkSync(tempWavPath);

              reject(new Error(`Speech recognition error: ${error}`));
            }
          );
        } catch (error) {
          // Cleanup on error
          if (fs.existsSync(tempWebmPath)) fs.unlinkSync(tempWebmPath);
          if (fs.existsSync(tempWavPath)) fs.unlinkSync(tempWavPath);
          reject(new Error(`Failed to process audio: ${error}`));
        }
      })
      .on('error', (err: Error) => {
        // Cleanup on error
        if (fs.existsSync(tempWebmPath)) fs.unlinkSync(tempWebmPath);
        if (fs.existsSync(tempWavPath)) fs.unlinkSync(tempWavPath);
        reject(new Error(`Audio conversion failed: ${err.message}`));
      })
      .save(tempWavPath);
  });
}

// Helper: Synthesize speech from text using Azure Speech Services
async function synthesizeSpeech(text: string, speechSDK: any): Promise<string> {
  return new Promise((resolve, reject) => {
    const speechConfig = speechSDK.SpeechConfig.fromSubscription(
      process.env.AZURE_SPEECH_KEY!,
      process.env.AZURE_SPEECH_REGION || 'swedencentral'
    );
    
    // Configure voice (using a clear, professional voice)
    speechConfig.speechSynthesisVoiceName = 'en-US-JennyNeural';
    
    // Set output format to MP3 for better browser compatibility
    speechConfig.speechSynthesisOutputFormat = speechSDK.SpeechSynthesisOutputFormat.Audio16Khz32KBitRateMonoMp3;
    
    // Create audio directory if it doesn't exist
    const audioDir = path.join(__dirname, 'audio');
    if (!fs.existsSync(audioDir)) {
      fs.mkdirSync(audioDir, { recursive: true });
    }
    
    const audioPath = path.join(audioDir, `answer-${Date.now()}.mp3`);
    const audioConfig = speechSDK.AudioConfig.fromAudioFileOutput(audioPath);
    
    const synthesizer = new speechSDK.SpeechSynthesizer(speechConfig, audioConfig);
    
    synthesizer.speakTextAsync(
      text,
      (result: any) => {
        synthesizer.close();
        
        if (result.reason === speechSDK.ResultReason.SynthesizingAudioCompleted) {
          console.log('🎵 TTS synthesis completed:', audioPath);
          resolve(audioPath);
        } else {
          const errorDetails = result.errorDetails;
          console.error('❌ TTS synthesis failed:', errorDetails);
          reject(new Error(`Speech synthesis failed: ${errorDetails}`));
        }
      },
      (error: any) => {
        synthesizer.close();
        console.error('❌ TTS error:', error);
        reject(error);
      }
    );
  });
}

// Voice search routes moved inline to avoid import issues
// app.use('/api', voiceSearchRouter);

// Serve built Fluent UI React app (from public/ in Docker, frontend-dist locally)
const frontendPath = process.env.NODE_ENV === 'production' 
  ? path.join(__dirname, '../public')
  : path.join(__dirname, '../frontend-dist');
app.use(express.static(frontendPath));

// Serve audio files for TTS playback with proper MIME types
app.use('/audio', express.static(path.join(__dirname, 'audio'), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.mp3')) {
      res.setHeader('Content-Type', 'audio/mpeg');
    } else if (filePath.endsWith('.wav')) {
      res.setHeader('Content-Type', 'audio/wav');
    }
  }
}));

// Serve temp audio files
app.use('/temp-audio', express.static(path.join(__dirname, '../temp-audio')));

// Optional upload middleware - only processes multipart requests
const optionalUpload = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.is('multipart/form-data')) {
        upload.single('image')(req, res, next);
    } else {
        next();
    }
};

// Serve Fluent UI React app by default
app.get('/', (req, res) => {
    const indexPath = process.env.NODE_ENV === 'production'
      ? path.join(__dirname, '../public/index.html')
      : path.join(__dirname, '../frontend-dist/index.html');
    res.sendFile(indexPath);
});

// Serve unified demos page (Demo 02 + 06 + 07)
app.get('/unified', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/unified.html'));
});

// Demo 02: Simple RAG endpoint
// Demo 02: Simple RAG with optional image upload (multi-modal)
app.post('/api/simple-rag', optionalUpload, async (req, res) => {
    try {
        // Rate limit check
        if (!checkRateLimit()) {
            res.status(429).json({
                error: 'Rate limit exceeded. Please wait a minute before trying again.',
                hint: 'You are hitting the Azure OpenAI quota limit. Wait 60 seconds or request a quota increase.'
            });
            return;
        }
        // Handle both JSON and multipart requests
        let question: string;
        const imageFile = req.file;

        // If multipart (with or without image), question is in req.body
        // If JSON, parse from body
        if (req.is('multipart/form-data')) {
            question = req.body.question;
        } else {
            question = req.body.question;
        }

        if (!question) {
            res.status(400).json({ error: 'Question is required' });
            return;
        }

        let visualAnalysis = null;
        let baseConfidence = 0.5;

        // If image provided, analyze it first with GPT-4 Vision
        if (imageFile) {
            console.log('🖼️ Image uploaded:', imageFile.originalname, `(${imageFile.size} bytes)`);

            const visionDeployment = process.env.AZURE_OPENAI_DEPLOYMENT_VISION || process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-5-1-chat';
            const base64Image = imageFile.buffer.toString('base64');
            const dataUrl = `data:${imageFile.mimetype};base64,${base64Image}`;

            const visionResponse = await fetch(
                `${process.env.AZURE_OPENAI_ENDPOINT}/openai/deployments/${visionDeployment}/chat/completions?api-version=2024-02-15-preview`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'api-key': process.env.AZURE_OPENAI_API_KEY || '',
                    },
                    body: JSON.stringify({
                        messages: [
                            {
                                role: 'system',
                                content: 'You are an image analyzer for an IT support system. Extract key information: what error code/message is shown? What UI elements are visible? What actions were being performed? Keep descriptions factual and concise - DO NOT provide troubleshooting advice yet.'
                            },
                            {
                                role: 'user',
                                content: [
                                    { type: 'text', text: `Describe what you see in this image related to: ${question}` },
                                    { type: 'image_url', image_url: { url: dataUrl, detail: 'low' } }
                                ]
                            }
                        ],
                        max_completion_tokens: 300
                    }),
                }
            );

            if (!visionResponse.ok) {
                throw new Error(`Vision API error: ${await visionResponse.text()}`);
            }

            const visionData = await visionResponse.json();
            visualAnalysis = visionData.choices[0].message.content;

            // Log token usage
            if (visionData.usage) {
                console.log(`📊 Vision API tokens: prompt=${visionData.usage.prompt_tokens}, completion=${visionData.usage.completion_tokens}, total=${visionData.usage.total_tokens}`);
            }

            console.log('👁️ Vision analysis completed');
            baseConfidence = 0.75; // Higher base confidence with visual context
        }

        // Call the RAG endpoint with the question (or visual analysis)
        const searchQuery = visualAnalysis ? `${question} ${visualAnalysis.substring(0, 200)}` : question;
        const ragEndpoint = process.env.RAG_ENDPOINT || 'http://localhost:7071/api/rag-search';
        const ragApiKey = process.env.RAG_API_KEY;

        const headers: HeadersInit = {
            'Content-Type': 'application/json',
        };

        if (ragApiKey) {
            headers['x-functions-key'] = ragApiKey;
        }

        const response = await fetch(ragEndpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify({ question: searchQuery }),
        });

        if (!response.ok) {
            throw new Error(`RAG endpoint returned ${response.status}`);
        }

        const data = await response.json();

        // Add visual insights if image was analyzed
        if (visualAnalysis) {
            data.visualInsights = visualAnalysis;
            data.confidence = Math.min(0.95, (data.confidence || baseConfidence) + 0.15);
        }

        res.json(data);

    } catch (error) {
        console.error('Simple RAG error:', error);
        res.status(500).json({
            error: 'Failed to process RAG search',
            details: error instanceof Error ? error.message : String(error)
        });
    }
});

// Demo 01: AI Triage endpoint
app.post('/api/triage', async (req, res) => {
    try {
        const { ticketText } = req.body;

        if (!ticketText) {
            res.status(400).json({ error: 'Ticket text is required' });
            return;
        }

        const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
        const apiKey = process.env.AZURE_OPENAI_API_KEY;
        const deployment = process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-5-1-chat';

        if (!endpoint) {
            throw new Error('AZURE_OPENAI_ENDPOINT not configured');
        }

        const systemPrompt = `You are a support ticket classifier. Analyze the ticket and classify it into ONE category and assign a priority.

Categories:
- Access: Login, password, account issues
- Network: VPN, connectivity, internet problems
- Billing: Charges, invoices, payments
- Software: Application issues, installation
- Other: Everything else

Priorities:
- High: Urgent, critical, emergency, system down
- Medium: Normal issues
- Low: Non-urgent, when you can

Respond ONLY with valid JSON in this exact format:
{"category": "Network", "priority": "Medium", "reasoning": "Brief explanation"}`;

        const url = `${endpoint}/openai/deployments/${deployment}/chat/completions?api-version=2024-08-01-preview`;

        const headers: HeadersInit = {
            'Content-Type': 'application/json',
        };

        if (apiKey) {
            headers['api-key'] = apiKey;
        }

        const response = await fetch(url, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: ticketText }
                ],
                max_completion_tokens: 200
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Azure OpenAI returned ${response.status}: ${errorText}`);
        }

        const data = await response.json();
        const content = data.choices[0]?.message?.content;

        if (!content) {
            throw new Error('No response from Azure OpenAI');
        }

        // Parse JSON response
        const result = JSON.parse(content.trim());

        res.json({
            category: result.category,
            priority: result.priority,
            reasoning: result.reasoning,
            usage: {
                prompt: data.usage?.prompt_tokens || 0,
                completion: data.usage?.completion_tokens || 0,
                total: data.usage?.total_tokens || 0
            }
        });

    } catch (error) {
        console.error('Triage error:', error);
        res.status(500).json({
            error: 'Failed to classify ticket',
            details: error instanceof Error ? error.message : String(error)
        });
    }
});

// Demo 03: Agent with Tools endpoint
app.post('/api/agent-tools', async (req, res) => {
    try {
        const { question } = req.body;

        if (!question) {
            res.status(400).json({ error: 'Question is required' });
            return;
        }

        console.log(`[Demo 03] Running agent with question: "${question}"`);

        // Try multiple paths for Demo 03 (local development vs Azure deployment)
        const fs = await import('fs');

        // Azure deployment path (relative to dist/server-unified.js)
        let demo03Path = path.join(__dirname, '../demos/03-agent-with-tools/agent');
        let scriptPath = path.join(demo03Path, 'dist', 'call-agent.js');
        console.log(`[Demo 03] Trying Azure path: ${scriptPath}`);

        // If not found, try local development path
        if (!fs.existsSync(scriptPath)) {
            demo03Path = path.join(__dirname, '../../../demos/03-agent-with-tools/agent');
            scriptPath = path.join(demo03Path, 'dist', 'call-agent.js');
            console.log(`[Demo 03] Trying local path: ${scriptPath}`);
        }

        // Check if script exists
        if (!fs.existsSync(scriptPath)) {
            console.log('⚠️  Demo 03 not available - script not found');
            console.log('⚠️  Checked paths:', { __dirname, demo03Path, scriptPath });
            res.status(503).json({
                error: 'Demo 03 (Agent with Tools) is not available in this deployment',
                hint: 'This demo requires the full repository context and runs best locally. Try running "npm run dev" in demos-ui/backend locally.'
            });
            return;
        }

        // Spawn Demo 03 agent as a child process
        const nodeExe = `"${process.execPath}"`;
        const quotedScriptPath = `"${scriptPath}"`;
        const childProcess = spawn(nodeExe, [quotedScriptPath, question], {
            cwd: demo03Path,
            shell: true,
            env: {
                ...process.env,
                AZURE_FUNCTION_APP_URL: process.env.AZURE_FUNCTION_APP_URL || 'http://localhost:7071/api'
            }
        });

        let output = '';
        let errorOutput = '';

        childProcess.stdout.on('data', (data) => {
            const text = data.toString();
            output += text;
            console.log('[Demo 03 Output]', text);
        });

        childProcess.stderr.on('data', (data) => {
            errorOutput += data.toString();
            console.error('[Demo 03 Error]', data.toString());
        });

        childProcess.on('close', (code) => {
            console.log(`[Demo 03] Process exited with code ${code}`);

            // DEBUG: Show full output to understand format
            console.log(`[Demo 03] Full output length: ${output.length} chars`);
            console.log(`[Demo 03] FULL Output:\n${output}\n--- END OUTPUT ---`);

            // Parse tool calls from complete output buffer
            const toolCalls: Array<{ name: string; arguments: any; result: any }> = [];

            // Match each tool execution block - handle multi-line JSON objects
            // console.log outputs JavaScript object notation, not JSON (no quotes on keys)
            // Pattern: Executing tool: NAME\n   Arguments: {...}\n   Result: {...}
            // Use [\s\S] instead of . to match across newlines, non-greedy up to "   Result:"
            const toolPattern = /Executing tool: (\w+)\s+Arguments:\s*([\s\S]+?)\s+Result:\s*([\s\S]+?)(?=\n(?:Executing tool:|\n📊|💬|✅|\[TELEMETRY\]|$))/g;

            console.log(`[Demo 03] Testing regex pattern against output...`);

            let match;
            while ((match = toolPattern.exec(output)) !== null) {
                const [, name, argsStr, resultStr] = match;

                console.log(`[Demo 03] Found match for tool: ${name}`);
                console.log(`[Demo 03] Args string (${argsStr.length} chars): ${argsStr.substring(0, 100)}`);
                console.log(`[Demo 03] Result string (${resultStr.length} chars): ${resultStr.substring(0, 100)}`);

                try {
                    // Agent now outputs proper JSON, so parse directly
                    const args = JSON.parse(argsStr.trim());
                    const result = JSON.parse(resultStr.trim());

                    toolCalls.push({
                        name: name,
                        arguments: args,
                        result: result
                    });

                    console.log(`[Demo 03] Successfully parsed tool call: ${name}`);
                } catch (error) {
                    console.error(`[Demo 03] Failed to parse tool call ${name}:`, error);
                    console.error(`[Demo 03] Raw args (first 200): ${argsStr.substring(0, 200)}`);
                    console.error(`[Demo 03] Raw result (first 200): ${resultStr.substring(0, 200)}`);
                }
            }

            console.log(`[Demo 03] Extracted ${toolCalls.length} tool calls from output`);

            if (code !== 0) {
                if (!res.headersSent) {
                    res.status(500).json({
                        error: 'Agent execution failed',
                        details: errorOutput || output,
                        code,
                        rawOutput: output
                    });
                }
                return;
            }

            // Extract final answer (capture everything after "✅ Assistant:" until end or [TELEMETRY])
            const answerMatch = output.match(/✅ Assistant:\s*([\s\S]+?)(?=\n\[📊 Total usage|\n\[JSON_OUTPUT\]|\n\[TELEMETRY\]|$)/);
            const answer = answerMatch ? answerMatch[1].trim() : 'Agent completed successfully';

            // Extract usage from JSON output
            const jsonMatch = output.match(/\[JSON_OUTPUT\](.+?)\[\/JSON_OUTPUT\]/);
            let usage: { prompt: number; completion: number; total: number } | undefined;

            if (jsonMatch) {
                try {
                    const jsonData = JSON.parse(jsonMatch[1]);
                    if (jsonData.usage) {
                        usage = jsonData.usage;
                        console.log(`[Demo 03] Extracted usage: prompt=${usage!.prompt}, completion=${usage!.completion}, total=${usage!.total}`);
                    }
                } catch (error) {
                    console.error('[Demo 03] Failed to parse JSON output:', error);
                }
            }

            // Extract user message
            const userMatch = output.match(/💬 User:\s*(.+?)(?=\n|$)/);
            const userMessage = userMatch ? userMatch[1].trim() : question;

            const conversationFlow = [
                { role: 'user', content: userMessage },
                { role: 'assistant', content: answer }
            ];

            console.log(`[Demo 03] Sending response with ${toolCalls.length} tool calls`);

            res.json({
                answer,
                toolCalls,
                conversationFlow,
                usage,
                rawOutput: output // Include for debugging
            });
        });

        childProcess.on('error', (error) => {
            console.error('[Demo 03] Spawn error:', error);
            if (!res.headersSent) {
                res.status(500).json({
                    error: 'Failed to start agent process',
                    details: error.message
                });
            }
        });

    } catch (error) {
        console.error('Agent tools error:', error);
        res.status(500).json({
            error: 'Failed to execute agent with tools',
            details: error instanceof Error ? error.message : String(error)
        });
    }
});

// Demo 06: Agentic Retrieval endpoint
app.post('/api/agentic-search', async (req, res) => {
    try {
        const { question } = req.body;

        if (!question) {
            res.status(400).json({ error: 'Question is required' });
            return;
        }

        // Set headers for streaming
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Transfer-Encoding', 'chunked');

        console.log('[Demo 06] Starting agentic search for:', question);

        // Track total token usage
        let totalUsage = { prompt: 0, completion: 0, total: 0 };

        try {
            // Step 1: Plan queries
            const planResult = await planQueries(question);
            const queries = planResult.queries;
            totalUsage.prompt += planResult.usage.prompt;
            totalUsage.completion += planResult.usage.completion;
            totalUsage.total += planResult.usage.total;
            console.log('[Demo 06] Planned queries:', queries);
            res.write(JSON.stringify({ type: 'queries', data: queries }) + '\n');

            // Step 2: Run parallel search
            const passages = await runSearchFanout(queries);
            console.log('[Demo 06] Found passages:', passages.length);
            res.write(JSON.stringify({ type: 'passages', data: passages }) + '\n');

            // Step 3: Merge results
            const mergeResult = await mergeResults(question, passages);
            totalUsage.prompt += mergeResult.usage.prompt;
            totalUsage.completion += mergeResult.usage.completion;
            totalUsage.total += mergeResult.usage.total;
            console.log('[Demo 06] Generated answer:', mergeResult.answer.substring(0, 100) + '...');
            res.write(JSON.stringify({ type: 'answer', data: mergeResult.answer }) + '\n');

            // Send token usage (always, even on partial completion)
            res.write(JSON.stringify({ type: 'usage', data: totalUsage }) + '\n');

            res.end();
            console.log('[Demo 06] Completed successfully');

        } catch (innerError) {
            // Send partial token usage if we collected any
            if (totalUsage.total > 0) {
                res.write(JSON.stringify({ type: 'usage', data: totalUsage }) + '\n');
            }
            // Send error message
            res.write(JSON.stringify({
                type: 'error',
                data: {
                    message: innerError instanceof Error ? innerError.message : String(innerError),
                    hint: 'Azure OpenAI quota exhausted. Your deployment has a tokens-per-minute (TPM) limit. Wait 60+ seconds or request a quota increase in Azure Portal.'
                }
            }) + '\n');
            res.end();
            console.error('[Demo 06] Error during processing:', innerError);
        }

    } catch (error) {
        console.error('Agentic search error:', error);
        if (!res.headersSent) {
            res.status(500).json({
                error: 'Failed to process agentic search',
                details: error instanceof Error ? error.message : String(error)
            });
        }
    }
});

// Demo 07: Multi-Agent Orchestration endpoint
// Calls Demo 07 CLI and parses the response
app.post('/api/multi-agent', async (req, res) => {
    try {
        // Check if Demo 07 is available
        if (!runMultiAgentOrchestrator) {
            res.status(503).json({
                error: 'Demo 07 (Multi-Agent Orchestration) is not available in this deployment',
                hint: 'This demo requires the full repository context and runs best locally'
            });
            return;
        }

        const { question } = req.body;

        if (!question) {
            res.status(400).json({ error: 'Question is required' });
            return;
        }

        // Call Demo 07 orchestrator directly (no spawn - much faster!)
        console.log('[Demo 07] Running multi-agent orchestrator for:', question);

        const result = await runMultiAgentOrchestrator(question);

        console.log('[Demo 07] Completed:', {
            type: result.triage.type,
            agents: result.agents.join(' → '),
            ticketId: result.ticketId
        });

        res.json(result);

    } catch (error) {
        console.error('Multi-agent error:', error);
        res.status(500).json({
            error: 'Failed to process multi-agent request',
            details: error instanceof Error ? error.message : String(error)
        });
    }
});

// Streaming RAG endpoint (used by Demo 02 streaming toggle)
app.post('/api/streaming-rag', async (req, res) => {
    try {
        const { question } = req.body;

        if (!question) {
            res.status(400).json({ error: 'Question is required' });
            return;
        }

        // Set headers for Server-Sent Events
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering

        console.log(`[Streaming RAG] Question: "${question}"`);

        // Step 1: Search knowledge base (same as Demo 02)
        const ragEndpoint = process.env.RAG_ENDPOINT || 'http://localhost:7071/api/rag-search';
        const ragApiKey = process.env.RAG_API_KEY;

        const headers: HeadersInit = {
            'Content-Type': 'application/json',
        };

        if (ragApiKey) {
            headers['x-functions-key'] = ragApiKey;
        }

        const ragResponse = await fetch(ragEndpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify({ question }),
        });

        if (!ragResponse.ok) {
            throw new Error(`RAG endpoint returned ${ragResponse.status}`);
        }

        const ragData = await ragResponse.json();
        const context = ragData.passages?.map((p: any) => p.content).join('\n\n') || '';

        // Step 2: Stream the answer using Azure OpenAI
        const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
        const apiKey = process.env.AZURE_OPENAI_API_KEY;
        const deployment = process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-5-1-chat';

        if (!endpoint || !apiKey) {
            throw new Error('Azure OpenAI credentials not configured');
        }

        const streamResponse = await fetch(
            `${endpoint}/openai/deployments/${deployment}/chat/completions?api-version=2024-08-01-preview`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'api-key': apiKey,
                },
                body: JSON.stringify({
                    messages: [
                        {
                            role: 'system',
                            content: 'You are a helpful IT support assistant. Use the provided context to answer questions accurately and concisely.',
                        },
                        {
                            role: 'user',
                            content: `Context:\n${context}\n\nQuestion: ${question}`,
                        },
                    ],
                    max_completion_tokens: 800,
                    stream: true // Enable streaming
                }),
            }
        );

        if (!streamResponse.ok) {
            throw new Error(`OpenAI API returned ${streamResponse.status}`);
        }

        // Stream the response to client
        const reader = streamResponse.body?.getReader();
        const decoder = new TextDecoder();

        if (!reader) {
            throw new Error('No response body');
        }

        let fullAnswer = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n').filter(line => line.trim() !== '');

            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    const data = line.slice(6);

                    if (data === '[DONE]') {
                        continue;
                    }

                    try {
                        const parsed = JSON.parse(data);
                        const content = parsed.choices?.[0]?.delta?.content || '';

                        if (content) {
                            fullAnswer += content;
                            // Send each token to client
                            res.write(`data: ${JSON.stringify({ content, done: false })}\n\n`);
                        }
                    } catch (e) {
                        // Skip invalid JSON
                    }
                }
            }
        }

        // Send completion signal with metadata
        res.write(`data: ${JSON.stringify({
            content: '',
            done: true,
            confidence: ragData.confidence,
            passages: ragData.passages
        })}\n\n`);

        res.end();

        console.log(`[Streaming RAG] Completed. Total length: ${fullAnswer.length} chars`);

    } catch (error) {
        console.error('Streaming RAG error:', error);
        res.write(`data: ${JSON.stringify({ error: 'Streaming failed', done: true })}\n\n`);
        res.end();
    }
});

// Multi-Modal RAG with Vision (Demo 02 image upload feature)
app.post('/api/multimodal-rag', upload.single('image'), async (req, res) => {
    console.log('🔵 Multimodal RAG request received');
    try {
        const { question } = req.body;
        const imageFile = req.file;

        console.log('Question:', question);
        console.log('Image file:', imageFile ? `${imageFile.originalname} (${imageFile.size} bytes)` : 'NO IMAGE');

        if (!imageFile) {
            res.status(400).json({ error: 'No image provided' });
            return;
        }

        if (!question) {
            res.status(400).json({ error: 'Question is required' });
            return;
        }

        // Convert image to base64
        const base64Image = imageFile.buffer.toString('base64');
        const imageUrl = `data:${imageFile.mimetype};base64,${base64Image}`;

        // Call Azure OpenAI with GPT-4 Vision
        const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
        const apiKey = process.env.AZURE_OPENAI_API_KEY;
        // Try vision-specific deployment first, fallback to main deployment (gpt-5-1-chat has vision)
        const deployment = process.env.AZURE_OPENAI_DEPLOYMENT_VISION || process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-5-1-chat';

        if (!endpoint || !apiKey) {
            res.status(500).json({ error: 'Azure OpenAI credentials not configured' });
            return;
        }

        console.log(`Using deployment: ${deployment} for vision analysis`);

        const visionResponse = await fetch(
            `${endpoint}/openai/deployments/${deployment}/chat/completions?api-version=2024-02-15-preview`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'api-key': apiKey,
                },
                body: JSON.stringify({
                    messages: [
                        {
                            role: 'system',
                            content: 'You are an IT support assistant analyzing screenshots, error messages, diagrams, and hardware photos. Provide detailed analysis and troubleshooting steps.',
                        },
                        {
                            role: 'user',
                            content: [
                                { type: 'text', text: question },
                                { type: 'image_url', image_url: { url: imageUrl } },
                            ],
                        },
                    ],
                    max_completion_tokens: 800
                }),
            }
        );

        if (!visionResponse.ok) {
            const errorText = await visionResponse.text();
            console.error('Vision API error:', errorText);
            res.status(500).json({
                error: 'Vision analysis failed',
                details: errorText
            });
            return;
        }

        const visionData = await visionResponse.json();
        const visualAnalysis = visionData.choices[0].message.content;

        // Optional: Enhance with RAG search based on extracted keywords
        let kbContext = null;
        let confidence = 0.75; // Default for vision-only responses
        let synthesizedAnswer = visualAnalysis;

        try {
            // Extract key terms from visual analysis for RAG search
            const ragEndpoint = process.env.RAG_ENDPOINT;
            const ragApiKey = process.env.RAG_API_KEY;

            console.log('RAG Config:', {
                hasEndpoint: !!ragEndpoint,
                hasApiKey: !!ragApiKey,
                endpoint: ragEndpoint ? ragEndpoint.substring(0, 30) + '...' : 'not set'
            });

            if (ragEndpoint && ragApiKey) {
                // Extract key terms from visual analysis or use the user's question
                // Try user question first (more targeted), fallback to visual analysis
                const searchQuery = question || visualAnalysis.split('.')[0];
                console.log('RAG search query:', searchQuery);

                const ragResponse = await fetch(ragEndpoint, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-functions-key': ragApiKey,
                    },
                    body: JSON.stringify({ question: searchQuery }),
                });

                if (ragResponse.ok) {
                    const ragData = await ragResponse.json();
                    console.log('RAG response:', JSON.stringify(ragData).substring(0, 200));

                    // RAG endpoint returns 'sources' array and 'answer', not 'passages'
                    // Convert sources to passage format for consistency
                    if (ragData.sources && ragData.sources.length > 0) {
                        kbContext = ragData.sources.map((source: string, index: number) => ({
                            content: source,
                            score: ragData.confidence || 0.6
                        }));
                    } else {
                        kbContext = [];
                    }
                    console.log('KB articles found:', kbContext.length);

                    // If KB context found, add citations to the visual analysis
                    if (kbContext.length > 0) {
                        confidence = Math.min(0.90, confidence + 0.15);

                        // Add inline citations to the answer
                        synthesizedAnswer = visualAnalysis;

                        // Append citation references
                        synthesizedAnswer += '\n\n**References:**';
                        kbContext.forEach((passage: any, index: number) => {
                            const preview = passage.content.substring(0, 100).trim();
                            synthesizedAnswer += `\n[${index + 1}] ${preview}...`;
                        });
                    }
                } else {
                    const errorText = await ragResponse.text();
                    console.warn('RAG endpoint returned error:', ragResponse.status, errorText);
                }
            } else {
                console.log('RAG enhancement disabled - missing configuration');
            }
        } catch (ragError) {
            console.warn('RAG enhancement skipped:', ragError);
            // Continue without KB context
        }

        res.json({
            answer: synthesizedAnswer,
            confidence,
            visualInsights: visualAnalysis,
            kbContext: kbContext || [],
            imageSize: `${imageFile.size} bytes`,
            imageType: imageFile.mimetype,
        });
    } catch (error) {
        console.error('Multi-modal RAG error:', error);
        res.status(500).json({
            error: 'Failed to process image',
            details: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        endpoints: {
            triage: '/api/triage',
            simpleRag: '/api/simple-rag',
            voiceTest: '/api/voice-test',
            voiceSearch: '/api/voice-search',
            agentTools: '/api/agent-tools',
            agenticSearch: '/api/agentic-search',
            multiAgent: '/api/multi-agent',
            streamingRag: '/api/streaming-rag',
            multimodalRag: '/api/multimodal-rag',
            hierarchicalClassify: '/api/hierarchical-classify'
        }
    });
});

// Demo 09: Hierarchical Classification
app.post('/api/hierarchical-classify', async (req, res) => {
    try {
        const { text } = req.body;

        if (!text) {
            return res.status(400).json({ error: 'Text is required' });
        }

        console.log('🎯 Hierarchical classification request:', text.substring(0, 100));

        // Get RAG function URL and key from environment
        const ragFunctionUrl = process.env.RAG_FUNCTION_URL || 'https://func-rag-7egpzzovabxku.azurewebsites.net/api/hierarchical-classify';
        const ragFunctionKey = process.env.RAG_FUNCTION_KEY;

        if (!ragFunctionKey) {
            console.error('❌ RAG_FUNCTION_KEY not configured');
            return res.status(500).json({ error: 'Classification service not configured' });
        }

        // Call the deployed Python hierarchical classification function
        const response = await fetch(ragFunctionUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-functions-key': ragFunctionKey
            },
            body: JSON.stringify({ text })
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ Classification function error:', response.status, errorText);
            return res.status(response.status).json({ 
                error: 'Classification failed',
                details: errorText
            });
        }

        const result = await response.json();
        console.log('✅ Classification result:', result.mainCategory, '/', result.subCategory, '-', Math.round(result.confidence * 100) + '%');

        res.json(result);
    } catch (error) {
        console.error('❌ Hierarchical classification error:', error);
        res.status(500).json({ 
            error: error instanceof Error ? error.message : 'Classification failed' 
        });
    }
});

app.listen(PORT, () => {
    console.log(`Unified Demo Server running on http://localhost:${PORT}`);
    console.log(`AI Triage (Demo 01): POST /api/triage`);
    console.log(`Simple RAG (Demo 02): POST /api/simple-rag`);
    console.log(`Voice Search (Demo 02): POST /api/voice-search`);
    console.log(`Agent Tools (Demo 03): POST /api/agent-tools`);
    console.log(`Agentic Retrieval (Demo 06): POST /api/agentic-search`);
    console.log(`Multi-Agent (Demo 07): POST /api/multi-agent`);
    console.log(`Hierarchical Classification (Demo 09): POST /api/hierarchical-classify`);
    console.log(`Streaming RAG (Demo 02 Toggle): POST /api/streaming-rag`);
    console.log(`Multi-Modal RAG (Demo 02 Image): POST /api/multimodal-rag`);
});
