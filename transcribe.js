const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const axios = require('axios');
const { promisify } = require('util');
const archiver = require('archiver');

const execAsync = promisify(exec);
const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const DOWNLOADS_DIR = './downloads';
const TRANSCRIPTS_DIR = './transcripts';

// Ensure folders exist
[DOWNLOADS_DIR, TRANSCRIPTS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Get video info (title)
async function getVideoInfo(url) {
  try {
    const { stdout } = await execAsync(`yt-dlp --print title "${url}"`);
    return stdout.trim();
  } catch (error) {
    console.error('Unable to get video title');
    return null;
  }
}

// Sanitize filename
function sanitizeFilename(filename) {
  return filename
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/\s+/g, '_')
    .substring(0, 100);
}

// Download YouTube video
async function downloadYouTube(url) {
  console.log(`Downloading: ${url}`);
  const timestamp = Date.now();
  const outputPath = path.join(DOWNLOADS_DIR, `${timestamp}`);
  
  await execAsync(`yt-dlp -f 'bestaudio' -o "${outputPath}" "${url}"`);
  
  const files = fs.readdirSync(DOWNLOADS_DIR);
  const downloadedFile = files.find(f => f.startsWith(timestamp.toString()));
  const actualPath = path.join(DOWNLOADS_DIR, downloadedFile);
  
  console.log(`Download complete: ${actualPath}`);
  return actualPath;
}

// Upload to AssemblyAI
async function uploadToAssemblyAI(filePath, apiKey) {
  console.log(`Uploading: ${filePath}`);
  
  const data = fs.readFileSync(filePath);
  const response = await axios.post(
    'https://api.assemblyai.com/v2/upload',
    data,
    {
      headers: {
        'authorization': apiKey,
        'content-type': 'application/octet-stream'
      }
    }
  );
  
  console.log('Upload complete');
  return response.data.upload_url;
}

// Start transcription
async function startTranscription(audioUrl, apiKey) {
  console.log('Starting transcription...');
  
  const response = await axios.post(
    'https://api.assemblyai.com/v2/transcript',
    {
      audio_url: audioUrl,
      language_code: 'zh'
    },
    {
      headers: {
        'authorization': apiKey,
        'content-type': 'application/json'
      }
    }
  );
  
  return response.data.id;
}

// Wait for transcription
async function waitForTranscription(transcriptId, apiKey) {
  console.log('Waiting for transcription to complete...');
  
  while (true) {
    const response = await axios.get(
      `https://api.assemblyai.com/v2/transcript/${transcriptId}`,
      {
        headers: {
          'authorization': apiKey
        }
      }
    );
    
    const { status, text } = response.data;
    
    if (status === 'completed') {
      console.log('Transcription complete!');
      return text;
    } else if (status === 'error') {
      throw new Error('Transcription failed');
    }
    
    await new Promise(resolve => setTimeout(resolve, 5000));
  }
}

// Save transcript
function saveTranscript(url, videoTitle, text, batchFolder) {
  const safeTitle = sanitizeFilename(videoTitle);
  const filename = `${safeTitle}.txt`;
  const filepath = path.join(batchFolder, filename);
  
  const content = `YouTube URL: ${url}\nTitle: ${videoTitle}\nDate: ${new Date().toISOString()}\n\n${text}`;
  fs.writeFileSync(filepath, content, 'utf8');
  
  console.log(`Transcript saved: ${filepath}`);
  return filepath;
}

// Process single video
async function processVideo(url, apiKey, batchFolder, onProgress) {
  try {
    onProgress({ status: 'info', message: `Processing: ${url}` });
    
    // Get video title
    const videoTitle = await getVideoInfo(url);
    if (!videoTitle) {
      throw new Error('Unable to get video info');
    }
    onProgress({ status: 'info', message: `Video title: ${videoTitle}` });
    
    // Download
    onProgress({ status: 'info', message: 'Downloading audio...' });
    const audioPath = await downloadYouTube(url);
    
    // Upload
    onProgress({ status: 'info', message: 'Uploading to AssemblyAI...' });
    const uploadUrl = await uploadToAssemblyAI(audioPath, apiKey);
    
    // Transcribe
    onProgress({ status: 'info', message: 'Transcribing...' });
    const transcriptId = await startTranscription(uploadUrl, apiKey);
    const text = await waitForTranscription(transcriptId, apiKey);
    
    // Save
    const savedPath = saveTranscript(url, videoTitle, text, batchFolder);
    
    // Clean up
    fs.unlinkSync(audioPath);
    onProgress({ status: 'success', message: `✅ Completed: ${videoTitle}` });
    
    return { success: true, title: videoTitle, path: savedPath };
    
  } catch (error) {
    onProgress({ status: 'error', message: `❌ Failed: ${url} - ${error.message}` });
    return { success: false, error: error.message };
  }
}

// API endpoint
app.post('/api/transcribe', async (req, res) => {
  const { apiKey, urls } = req.body;
  
  if (!apiKey || !urls || urls.length === 0) {
    return res.status(400).json({ 
      success: false, 
      error: 'API key and URLs are required' 
    });
  }
  
  // Create batch folder
  const batchName = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0] + '_' + Date.now();
  const batchFolder = path.join(TRANSCRIPTS_DIR, batchName);
  fs.mkdirSync(batchFolder, { recursive: true });
  
  // Set up SSE
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  
  const sendProgress = (data) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };
  
  sendProgress({ 
    status: 'start', 
    message: `Starting batch processing: ${urls.length} videos`,
    batchFolder 
  });
  
  // Process videos
  const results = [];
  for (let i = 0; i < urls.length; i++) {
    sendProgress({ 
      status: 'progress', 
      current: i + 1, 
      total: urls.length,
      message: `Processing video ${i + 1}/${urls.length}` 
    });
    
    const result = await processVideo(
      urls[i], 
      apiKey, 
      batchFolder,
      sendProgress
    );
    
    results.push(result);
  }
  
  // Create ZIP file
  const zipPath = path.join(TRANSCRIPTS_DIR, `${batchName}.zip`);
  const output = fs.createWriteStream(zipPath);
  const archive = archiver('zip', { zlib: { level: 9 } });
  
  archive.pipe(output);
  archive.directory(batchFolder, false);
  await archive.finalize();
  
  await new Promise(resolve => output.on('close', resolve));
  
  sendProgress({ 
    status: 'complete', 
    message: '🎉 All done!',
    results,
    downloadUrl: `/download/${batchName}.zip`
  });
  
  res.end();
});

// Download endpoint
app.get('/download/:filename', (req, res) => {
  const filename = req.params.filename;
  const filepath = path.join(TRANSCRIPTS_DIR, filename);
  
  if (fs.existsSync(filepath)) {
    res.download(filepath);
  } else {
    res.status(404).json({ error: 'File not found' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Transcription API is running' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`🚀 Transcription Server Started`);
  console.log(`${'='.repeat(60)}`);
  console.log(`\n📱 Open your browser: http://localhost:${PORT}`);
  console.log(`\n🔗 API Endpoints:`);
  console.log(`   POST /api/transcribe - Start transcription`);
  console.log(`   GET  /download/:file - Download results`);
  console.log(`\n💡 Make sure you have:`);
  console.log(`   - yt-dlp installed`);
  console.log(`   - AssemblyAI API key`);
  console.log(`\n🛑 Press CTRL+C to stop`);
  console.log(`${'='.repeat(60)}\n`);
});