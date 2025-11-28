# Demo 02: Voice Integration

This branch adds voice recording and response capabilities to Demo 02 (RAG Search).

## 🎤 New Features

- **Voice Input**: Record questions using your microphone
- **Speech-to-Text**: Uses Azure AI Speech to transcribe your voice
- **Voice Output**: AI responses are automatically converted to speech using Azure Text-to-Speech
- **Audio Playback Control**: Stop audio playback at any time with dedicated stop button
- **Seamless Integration**: Works with existing RAG pipeline and image upload features

## 🔧 Technical Implementation

### Frontend Changes:
- **New Hook**: `useVoiceRecording` - Handles browser audio recording with MediaRecorder API
- **Enhanced Demo02**: Added microphone button next to image upload, audio playback controls
- **Web Audio API**: Browser-based voice recording with optimized settings (16kHz, noise suppression)
- **Audio State Management**: Tracks currently playing audio with stop functionality

### Backend Changes:
- **Voice Search Endpoint**: `/api/voice-search` - Processes audio files and returns both text and audio responses
- **Azure Speech Integration**: 
  - **STT**: Converts WebM audio to WAV (16kHz PCM mono) then transcribes using Azure Speech SDK
  - **TTS**: Synthesizes speech using `en-US-JennyNeural` voice in MP3 format (16kHz 32kbit)
- **Audio Processing**: FFmpeg for format conversion, temporary file management
- **Static Audio Serving**: Dedicated `/audio/` endpoint for MP3 playback with proper MIME types

## 🚀 Demo Flow

1. **User clicks microphone button** → Starts recording (button changes to "Stop Recording")
2. **User speaks question** → Audio captured in browser (WebM format, 16kHz)
3. **Stop recording** → Audio sent to `/api/voice-search` endpoint
4. **Audio Conversion** → FFmpeg converts WebM to WAV (16kHz PCM mono)
5. **Speech-to-Text** → Azure Speech SDK transcribes audio to text
6. **RAG Search** → Hybrid search (vector + semantic) finds relevant knowledge
7. **Answer Generation** → GPT-5.1-chat generates answer from context
8. **Text-to-Speech** → Azure Speech SDK synthesizes answer to MP3
9. **Response** → Text, confidence, sources, and audio URL returned to frontend
10. **Display & Playback** → Results displayed, audio automatically plays
11. **Stop Control** → User can stop audio playback anytime with "Stop Audio" button

## 🛠️ Setup Requirements

### Environment Variables:
```bash
# Add to your .env file:
AZURE_SPEECH_KEY=your-speech-service-key
AZURE_SPEECH_REGION=swedencentral
```

### Dependencies:
```bash
# Backend dependencies (already added to package.json):
npm install microsoft-cognitiveservices-speech-sdk fluent-ffmpeg

# Note: FFmpeg binary required on system PATH
# Windows: Install via WinGet (already configured in code)
```

### Azure Speech Service:
1. Create Azure Speech Service resource
2. Copy key and region to environment variables
3. Ensure same region as your OpenAI service for optimal latency

## 🎯 Live Demo Script

> **"Now let me show you our bidirectional voice-enabled AI agent..."**

1. **Open Demo 02** in the browser
2. **Click the microphone button** (appears next to image upload)
3. **Ask: "How do I reset my VPN password?"**
4. **Show real-time processing**:
   - Red recording indicator appears
   - Button changes to "Stop Recording"
   - Audio uploads automatically when stopped
   - Transcription appears in text box
   - Loading spinner shows RAG search in progress
   - Knowledge base results displayed with confidence score
5. **AI responds with voice** - audio plays automatically
6. **Demonstrate stop control**: Click "Stop Audio" button to interrupt playback
7. **Ask follow-up**: "What if that doesn't work?" (demonstrate conversation flow)
8. **Show multimodal**: Can combine voice with image upload for complex queries

## 🔥 Why This Works

- **Low Effort**: Builds on existing Demo 02 infrastructure (RAG search, image upload)
- **High Impact**: Bidirectional voice interaction feels futuristic and natural
- **Conference Ready**: Real-time demo with visual feedback and fallbacks
- **Enterprise Ready**: Uses Azure services for production scalability
- **Accessible**: Voice interface reduces barriers for users
- **Complete Pipeline**: End-to-end voice → search → voice response in seconds

## 📱 Browser Support

- **Chrome/Edge**: Full support with Web Audio API
- **Safari**: Requires user permission for microphone access
- **Mobile**: Works on modern mobile browsers

## 🔧 Troubleshooting

### No Microphone Button:
- Browser doesn't support Web Audio API (check browser compatibility)
- Check microphone permissions in browser settings
- Localhost is OK for dev, but production requires HTTPS for microphone access

### Audio Recording Fails:
- Microphone permissions denied - check browser permission prompt
- Browser security restrictions (must be HTTPS or localhost)
- Check console for detailed errors from MediaRecorder API

### Voice Response Doesn't Play:
- Azure Speech service not configured properly
- Check `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` in environment variables
- Audio URL path issue - frontend must use full `http://localhost:3000/audio/...` during dev
- Check browser console for audio playback errors
- Verify MP3 files are being created in `demos-ui/backend/dist/audio/`

### FFmpeg Errors:
- FFmpeg not found on system PATH
- Windows: Install via `winget install Gyan.FFmpeg`
- Check FFmpeg path configuration in `server-unified.ts`

### Audio Quality Issues:
- Input: Ensure quiet environment, good microphone
- Output: Check Azure Speech voice settings (currently `en-US-JennyNeural` at 16kHz)

## 🚀 Future Enhancements

- **Real-time STT**: Stream audio during recording for instant transcription
- **Voice Commands**: "Search for...", "Create ticket...", "Escalate to human", etc.
- **Custom Voices**: Brand-specific voice synthesis, multiple voice options
- **Multi-language**: Automatic language detection and response in same language
- **Conversation Memory**: Multi-turn voice conversations with context
- **Voice Interruption**: Allow users to interrupt AI mid-response
- **Teams Integration**: Voice bot for Microsoft Teams channels
- **Voice Analytics**: Track common voice queries, sentiment analysis
- **Offline Mode**: Local STT/TTS for privacy-sensitive scenarios

---

**This demonstrates the power of combining Azure AI services for a complete voice-enabled experience! 🎙️**
