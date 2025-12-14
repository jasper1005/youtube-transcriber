# 🎬 YouTube Transcriber

A web-based tool for transcribing YouTube videos using AssemblyAI. Features a clean UI with real-time progress tracking and batch processing support.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D14.0.0-brightgreen.svg)

## ✨ Features

- 🎨 **Clean Web UI** - Simple, intuitive interface
- 📊 **Real-time Progress** - Live progress bar and logs
- 📦 **Batch Processing** - Transcribe multiple videos at once
- 💾 **Auto Download** - Get all transcripts in a ZIP file
- 🔐 **Secure** - API key stored only in memory
- 🚀 **Fast** - Parallel processing support

## 🚀 Quick Start

### Prerequisites

- Node.js (v14 or higher)
- [yt-dlp](https://github.com/yt-dlp/yt-dlp) installed
- [AssemblyAI API key](https://www.assemblyai.com/)

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/YOUR_USERNAME/youtube-transcriber.git
cd youtube-transcriber
```

2. **Install dependencies**
```bash
npm install
```

3. **Install yt-dlp**
```bash
# macOS
brew install yt-dlp

# Linux
sudo apt install yt-dlp

# Windows (with Chocolatey)
choco install yt-dlp
```

4. **Start the server**
```bash
npm start
```

5. **Open browser**
Navigate to http://localhost:3000

## 📖 Usage

1. **Enter API Key**: Input your AssemblyAI API key
2. **Add URLs**: Enter YouTube video URLs (click + to add more)
3. **Start**: Click "Start Transcription"
4. **Monitor**: Watch real-time progress
5. **Download**: Get ZIP file with all transcripts

## 🛠️ Technology Stack

- **Backend**: Node.js, Express
- **API**: AssemblyAI
- **Video Download**: yt-dlp
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **Real-time**: Server-Sent Events (SSE)

## 📁 Project Structure

```
youtube-transcriber/
├── transcribe-server.js    # Main server file
├── package.json            # Dependencies
├── .gitignore             # Git ignore rules
├── README.md              # This file
├── downloads/             # Temp audio files (gitignored)
└── transcripts/           # Output transcripts (gitignored)
```

## ⚙️ Configuration

### Environment Variables (Optional)

Create a `.env` file:
```env
PORT=3000
```

### API Costs

AssemblyAI pricing:
- ~$0.37 per hour of audio (as of Dec 2024)
- Check [AssemblyAI pricing](https://www.assemblyai.com/pricing) for current rates

## 🐛 Troubleshooting

### "Cannot GET /"
- Server not running → Run `npm start`

### "yt-dlp not found"
- Install yt-dlp (see Installation section)

### "Invalid API key"
- Check your AssemblyAI API key
- Get one at https://www.assemblyai.com/

### Port already in use
```bash
# Find and kill process on port 3000
lsof -ti:3000 | xargs kill -9
```

## 📄 License

This project is licensed under the MIT License.

## 🙏 Acknowledgments

- [AssemblyAI](https://www.assemblyai.com/) - Transcription API
- [yt-dlp](https://github.com/yt-dlp/yt-dlp) - YouTube downloader
- [Express.js](https://expressjs.com/) - Web framework

---

Made with ❤️