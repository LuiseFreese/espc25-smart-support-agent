# Demo 02: Voice Integration

This branch adds voice recording and response capabilities to Demo 02 (RAG Search).

## 🎤 New Features

- **Voice Input**: Record questions using your microphone
- **Speech-to-Text**: Uses Azure AI Speech to transcribe your voice
- **Voice Output**: AI responses are converted to speech using Azure Text-to-Speech
- **Seamless Integration**: Works with existing RAG pipeline

## 🔧 Technical Implementation

### Frontend Changes:
- **New Hook**: `useVoiceRecording` - Handles browser audio recording
- **Enhanced Demo02**: Added microphone button and audio player
- **Web Audio API**: Browser-based voice recording with optimized settings

### Backend Changes:
- **Voice Search Endpoint**: `/api/voice-search` - Processes audio files
- **Azure Speech Integration**: STT and TTS using Azure Cognitive Services
- **Audio File Management**: Temporary storage with automatic cleanup

## 🚀 Demo Flow

1. **User clicks microphone button** → Starts recording
2. **User speaks question** → Audio captured in browser
3. **Stop recording** → Audio sent to `/api/voice-search`
4. **Speech-to-Text** → Azure Speech converts audio to text
5. **RAG Search** → Existing Demo 02 pipeline processes the question
6. **Text-to-Speech** → Answer converted to audio
7. **Response** → Both text and audio returned to frontend
8. **Audio Playback** → User hears the AI's voice response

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
npm install microsoft-cognitiveservices-speech-sdk
```

### Azure Speech Service:
1. Create Azure Speech Service resource
2. Copy key and region to environment variables
3. Ensure same region as your OpenAI service for optimal latency

## 🎯 Live Demo Script

> **"Now let me show you our voice-enabled AI agent..."**

1. **Open Demo 02** in the browser
2. **Click the microphone button** 
3. **Ask: "How do I reset my VPN password?"**
4. **Show real-time processing**:
   - Audio recording indicator
   - Transcription appears in text box
   - RAG search processing
   - Knowledge base results
5. **AI responds with voice** - click play button
6. **Ask follow-up**: "What if that doesn't work?"
7. **Demonstrate full conversation flow**

## 🔥 Why This Works

- **Low Effort**: Builds on existing Demo 02 infrastructure
- **High Impact**: Voice interaction feels futuristic and natural
- **Conference Ready**: Real-time demo with fallbacks
- **Enterprise Ready**: Uses Azure services for production scalability

## 📱 Browser Support

- **Chrome/Edge**: Full support with Web Audio API
- **Safari**: Requires user permission for microphone access
- **Mobile**: Works on modern mobile browsers

## 🔧 Troubleshooting

### No Microphone Button:
- Browser doesn't support Web Audio API
- Check microphone permissions
- Use HTTPS (required for microphone access)

### Audio Recording Fails:
- Microphone permissions denied
- Browser security restrictions
- Check console for detailed errors

### Voice Response Doesn't Play:
- Azure Speech service not configured
- Check `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`
- Verify audio file generation in `/temp-audio/`

## 🚀 Future Enhancements

- **Real-time STT**: Stream audio during recording
- **Voice Commands**: "Search for...", "Create ticket...", etc.
- **Custom Voices**: Brand-specific voice synthesis
- **Multi-language**: Automatic language detection
- **Teams Integration**: Voice bot for Microsoft Teams

---

**This demonstrates the power of combining Azure AI services for a complete voice-enabled experience! 🎙️**
