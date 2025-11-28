import express from 'express';
import multer from 'multer';
import { SpeechConfig, AudioConfig, SpeechRecognizer, SpeechSynthesizer, SpeechSynthesisOutputFormat, AudioInputStream, PushAudioInputStream } from 'microsoft-cognitiveservices-speech-sdk';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs/promises';

const router = express.Router();

// Configure multer for audio file uploads (memory storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
  },
  fileFilter: (req, file, cb) => {
    // Accept audio files
    if (file.mimetype.startsWith('audio/')) {
      cb(null, true);
    } else {
      cb(new Error('Only audio files are allowed'));
    }
  },
});

// Azure Speech Service configuration
const speechKey = process.env.AZURE_SPEECH_KEY;
const speechRegion = process.env.AZURE_SPEECH_REGION || 'swedencentral';

interface VoiceSearchResponse {
  transcription?: string;
  answer?: string;
  confidence?: number;
  audioUrl?: string;
  sources?: Array<{ title: string; url: string }>;
  passages?: Array<{ title: string; content: string; score?: number }>;
  usage?: {
    prompt: number;
    completion: number;
    total: number;
  };
}

// Test endpoint to verify the router is working
router.get('/voice-test', (req, res) => {
  res.json({
    message: 'Voice router is working!',
    speechKeyAvailable: !!speechKey,
    speechRegion: speechRegion
  });
});

// POST /api/voice-search - Process voice input and return voice response
router.post('/voice-search', upload.single('audio'), async (req, res) => {
  console.log('🎤 Voice search request received');
  console.log('   File:', req.file ? `${req.file.originalname} (${req.file.size} bytes)` : 'NO FILE');
  console.log('   Speech Key Available:', !!speechKey);

  try {
    if (!req.file) {
      console.log('❌ No audio file provided');
      return res.status(400).json({ error: 'No audio file provided' });
    }

    if (!speechKey) {
      console.log('❌ Azure Speech service not configured');
      return res.status(500).json({ error: 'Azure Speech service not configured' });
    }

    let transcription = '';
    let ragResponse: any = {};

    // Step 1: Speech-to-Text (STT)
    try {
      transcription = await speechToText(req.file.buffer);
      console.log('Transcribed text:', transcription);

      if (!transcription) {
        return res.status(400).json({ error: 'Could not transcribe audio' });
      }
    } catch (error) {
      console.error('STT Error:', error);
      return res.status(500).json({ error: 'Speech recognition failed' });
    }

    // Step 2: Call existing RAG search endpoint
    try {
      const ragApiUrl = process.env.RAG_ENDPOINT || 'http://localhost:7071/api/rag-search';
      const ragApiKey = process.env.RAG_API_KEY;

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      if (ragApiKey) {
        headers['x-functions-key'] = ragApiKey;
      }

      const ragResponse_fetch = await fetch(ragApiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({ question: transcription }),
      });

      if (!ragResponse_fetch.ok) {
        console.error('RAG API error:', ragResponse_fetch.statusText);
        return res.status(500).json({ error: 'Knowledge base search failed' });
      }

      ragResponse = await ragResponse_fetch.json();
      console.log('RAG response:', ragResponse);
    } catch (error) {
      console.error('RAG Error:', error);
      return res.status(500).json({ error: 'Knowledge base search failed' });
    }

    // Step 3: Text-to-Speech (TTS) for the answer
    let audioUrl = '';
    if (ragResponse.answer) {
      try {
        audioUrl = await textToSpeech(ragResponse.answer);
        console.log('Generated audio URL:', audioUrl);
      } catch (error) {
        console.error('TTS Error:', error);
        // Continue without audio - don't fail the whole request
      }
    }

    // Step 4: Return combined response
    const response: VoiceSearchResponse = {
      transcription,
      answer: ragResponse.answer,
      confidence: ragResponse.confidence,
      audioUrl,
      sources: ragResponse.sources,
      passages: ragResponse.passages,
      usage: ragResponse.usage,
    };

    res.json(response);

  } catch (error) {
    console.error('Voice search error:', error);
    res.status(500).json({ error: 'Voice search processing failed' });
  }
});

// Helper: Convert audio buffer to text using Azure Speech STT
async function speechToText(audioBuffer: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    const speechConfig = SpeechConfig.fromSubscription(speechKey!, speechRegion);
    speechConfig.speechRecognitionLanguage = 'en-US';

    try {
      // Create push audio input stream
      const pushStream = AudioInputStream.createPushStream();
      const audioConfig = AudioConfig.fromStreamInput(pushStream);

      const recognizer = new SpeechRecognizer(speechConfig, audioConfig);

      recognizer.recognizeOnceAsync(
        (result) => {
          recognizer.close();
          pushStream.close();

          if (result.text && result.text.trim()) {
            resolve(result.text.trim());
          } else {
            reject(new Error('No speech recognized in audio'));
          }
        },
        (error) => {
          recognizer.close();
          pushStream.close();
          reject(new Error(`Speech recognition failed: ${error}`));
        }
      );

      // Write the audio buffer to the stream
      const arrayBuffer = audioBuffer.buffer.slice(audioBuffer.byteOffset, audioBuffer.byteOffset + audioBuffer.byteLength) as ArrayBuffer;
      pushStream.write(arrayBuffer);
      pushStream.close();

    } catch (error) {
      reject(new Error(`Failed to process audio: ${error}`));
    }
  });
}

// Helper: Convert text to speech and return URL to audio file
async function textToSpeech(text: string): Promise<string> {
  return new Promise(async (resolve, reject) => {
    const speechConfig = SpeechConfig.fromSubscription(speechKey!, speechRegion);
    speechConfig.speechSynthesisVoiceName = 'en-US-AriaNeural'; // Natural female voice
    speechConfig.speechSynthesisOutputFormat = SpeechSynthesisOutputFormat.Audio16Khz32KBitRateMonoMp3;

    const synthesizer = new SpeechSynthesizer(speechConfig);

    synthesizer.speakTextAsync(
      text,
      async (result) => {
        synthesizer.close();

        if (result.audioData) {
          try {
            // Save audio to temporary file
            const __filename = fileURLToPath(import.meta.url);
            const __dirname = dirname(__filename);
            const audioDir = join(__dirname, '../../../temp-audio');

            // Ensure directory exists
            await fs.mkdir(audioDir, { recursive: true });

            const filename = `voice-response-${Date.now()}.mp3`;
            const filePath = join(audioDir, filename);

            await fs.writeFile(filePath, Buffer.from(result.audioData));

            // Return URL for client to access
            const audioUrl = `/temp-audio/${filename}`;
            resolve(audioUrl);
          } catch (error) {
            reject(error);
          }
        } else {
          reject(new Error('No audio data generated'));
        }
      },
      (error) => {
        synthesizer.close();
        reject(error);
      }
    );
  });
}

// Cleanup route - delete old audio files (optional)
router.delete('/voice-search/cleanup', async (req, res) => {
  try {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = dirname(__filename);
    const audioDir = join(__dirname, '../../../temp-audio');

    const files = await fs.readdir(audioDir);
    const now = Date.now();

    // Delete files older than 1 hour
    for (const file of files) {
      const filePath = join(audioDir, file);
      const stats = await fs.stat(filePath);
      if (now - stats.mtimeMs > 60 * 60 * 1000) {
        await fs.unlink(filePath);
      }
    }

    res.json({ message: 'Cleanup completed' });
  } catch (error) {
    console.error('Cleanup error:', error);
    res.status(500).json({ error: 'Cleanup failed' });
  }
});

export default router;

console.log('🎤 Voice Search: POST /api/voice-search');
