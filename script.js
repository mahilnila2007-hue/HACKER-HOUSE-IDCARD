/* ==========================================================================
   Frame In Goa – Hacker House Goa 2026
   Core Engine: Face Detection, HEIC Converter, Canvas Renderer & Judge Animation
   ========================================================================== */

// Global State
let currentMode = 'pass'; // 'pass' or 'frame'
let uploadedImageElement = null;
let detectedFaceBox = null;
let currentPassTitle = '';

// Titles Array for Builder Pass
const BUILDER_TITLES = [
  "Neural Architect",
  "Code Surfer",
  "Cloud Nomad",
  "Bug Hunter",
  "Innovation Pilot",
  "AI Explorer",
  "Hardware Hacker",
  "Byte Captain",
  "Prompt Engineer",
  "Coffee Compiler",
  "Full Stack Voyager",
  "Kernel Builder"
];

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  loadVideo();
  setupDragAndDrop();
  loadFaceApiModels();
  currentPassTitle = generateBuilderTitle();
});

// Load Video handling
function loadVideo() {
  const video = document.getElementById('bg-video');
  if (video) {
    video.play().catch(err => {
      console.log('Autoplay muted playback started:', err);
    });
  }
}

// Pre-load face-api tiny detector models
async function loadFaceApiModels() {
  try {
    if (typeof faceapi !== 'undefined' && faceapi.nets && faceapi.nets.tinyFaceDetector) {
      await faceapi.nets.tinyFaceDetector.loadFromUri('libs/models');
      console.log('Face-api models loaded successfully.');
    }
  } catch (err) {
    console.warn('Face-api model load fallback active:', err);
  }
}

// Generate random builder title
function generateBuilderTitle() {
  const index = Math.floor(Math.random() * BUILDER_TITLES.length);
  return BUILDER_TITLES[index];
}

// Switch UI Tabs
function switchTab(mode) {
  currentMode = mode;
  const tabPass = document.getElementById('tabPass');
  const tabFrame = document.getElementById('tabFrame');
  const generateBtn = document.getElementById('generateBtn');

  if (mode === 'pass') {
    tabPass.classList.add('active');
    tabFrame.classList.remove('active');
    generateBtn.innerHTML = '<span>⚡ Generate Official Pass</span>';
  } else {
    tabFrame.classList.add('active');
    tabPass.classList.remove('active');
    generateBtn.innerHTML = '<span>🖼️ Create Profile Frame</span>';
  }
}

function setModeAndScroll(mode) {
  switchTab(mode);
  document.getElementById('generator').scrollIntoView({ behavior: 'smooth' });
}

// Drag and Drop Upload Handler
function setupDragAndDrop() {
  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');

  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, preventDefaults, false);
  });

  function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  }

  ['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, () => dropZone.classList.add('dragover'), false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, () => dropZone.classList.remove('dragover'), false);
  });

  dropZone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files.length > 0) {
      handleFiles(files[0]);
    }
  });

  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleFiles(e.target.files[0]);
    }
  });
}

// Handle Uploaded File (JPG, PNG, WEBP, HEIC)
async function handleFiles(file) {
  const uploadText = document.getElementById('uploadText');
  const preview = document.getElementById('imagePreview');

  uploadText.innerText = 'Processing Image...';

  let imageBlob = file;

  // Convert HEIC if needed
  if (file.name.toLowerCase().endsWith('.heic') || file.name.toLowerCase().endsWith('.heif') || file.type === 'image/heic') {
    imageBlob = await convertHEIC(file);
  }

  const url = URL.createObjectURL(imageBlob);
  const img = new Image();
  img.crossOrigin = 'anonymous';

  img.onload = () => {
    uploadedImageElement = img;
    preview.src = url;
    preview.style.display = 'block';
    uploadText.innerText = 'Photo Ready! Click Generate';
  };

  img.src = url;
}

// HEIC Conversion using heic2any
async function convertHEIC(file) {
  try {
    if (typeof heic2any !== 'undefined') {
      const converted = await heic2any({
        blob: file,
        toType: 'image/jpeg',
        quality: 0.9
      });
      return Array.isArray(converted) ? converted[0] : converted;
    }
  } catch (err) {
    console.warn('HEIC conversion warning:', err);
  }
  return file;
}

// Face Detection with Face-API & Smart Fallback
async function detectFace(imgElement) {
  try {
    if (typeof faceapi !== 'undefined' && faceapi.nets.tinyFaceDetector.params) {
      const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.4 });
      const detection = await faceapi.detectSingleFace(imgElement, options);
      if (detection && detection.box) {
        return detection.box;
      }
    }
  } catch (err) {
    console.warn('Face detection fallback:', err);
  }
  
  // Smart Fallback: Crop center square of image
  const minDim = Math.min(imgElement.width, imgElement.height);
  return {
    x: (imgElement.width - minDim) / 2,
    y: (imgElement.height - minDim) / 2,
    width: minDim,
    height: minDim
  };
}

// Crop Face with tight portrait zoom (face fills the circle naturally)
function cropFace(img, box) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  // Calculate face center
  const faceCenterX = box.x + box.width / 2;
  const faceCenterY = box.y + box.height / 2;

  // Set crop size to ~2.0x face size for a tight portrait (face prominent in circle)
  let cropSize = Math.max(box.width, box.height) * 2.0;

  // Ensure crop size does not exceed image dimensions
  const maxDim = Math.min(img.width, img.height);
  if (cropSize > maxDim) cropSize = maxDim;

  // Position crop box: face center at 45% from top for natural portrait framing
  let cropX = faceCenterX - cropSize / 2;
  let cropY = faceCenterY - cropSize * 0.45;

  // Clamp within image bounds
  if (cropX < 0) cropX = 0;
  if (cropY < 0) cropY = 0;
  if (cropX + cropSize > img.width) cropX = img.width - cropSize;
  if (cropY + cropSize > img.height) cropY = img.height - cropSize;

  canvas.width = cropSize;
  canvas.height = cropSize;

  ctx.drawImage(img, cropX, cropY, cropSize, cropSize, 0, 0, cropSize, cropSize);
  return canvas;
}

// Process and Trigger Generation
async function processAndGenerate() {
  if (!uploadedImageElement) {
    alert('Please upload a photo first!');
    return;
  }

  const spinner = document.getElementById('loadingOverlay');
  const previewSec = document.getElementById('previewSection');
  const spinnerText = document.getElementById('spinnerText');

  previewSec.style.display = 'grid';
  spinner.classList.add('active');
  spinnerText.innerText = 'Detecting Face & Processing Image...';

  // 1. Detect Face
  const faceBox = await detectFace(uploadedImageElement);
  detectedFaceBox = faceBox;

  // 2. Render Canvas
  spinnerText.innerText = 'Rendering High-Res Canvas...';

  if (currentMode === 'pass') {
    await generateBuilderPass();
  } else {
    await generateProfileFrame();
  }

  // Hide spinner
  setTimeout(() => {
    spinner.classList.remove('active');
    showPreview();
  }, 400);
}

// Generate Builder Pass Canvas
async function generateBuilderPass() {
  const canvas = document.getElementById('resultCanvas');
  const ctx = canvas.getContext('2d');

  // ID Card Template Dimensions: 1086 x 1448
  canvas.width = 1086;
  canvas.height = 1448;

  // Load Template Image
  const templateImg = new Image();
  templateImg.src = 'assets/idcard.png';
  await new Promise(r => templateImg.onload = r);

  // Draw Template Background
  ctx.drawImage(templateImg, 0, 0, 1086, 1448);

  // Photo Circle Parameters (measured via pixel analysis of template)
  const centerX = 272;
  const centerY = 441;
  const holeRadius = 204;   // Slightly larger than blue fill edge (194-203) to remove ALL blue
  const drawRadius = 215;   // Photo draw size extends behind the neon ring for seamless framing

  // Crop Face with tight portrait zoom
  const croppedCanvas = cropFace(uploadedImageElement, detectedFaceBox);

  // Step 1: Cut a circle hole in the template to remove the blue fill
  // (destination-out erases existing pixels within the circle)
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(centerX, centerY, holeRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Step 2: Draw the photo BEHIND the template (visible through the hole)
  // (destination-over draws new content behind existing content)
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.drawImage(croppedCanvas, centerX - drawRadius, centerY - drawRadius, drawRadius * 2, drawRadius * 2);
  ctx.restore();

  // Reset composite mode to normal
  ctx.globalCompositeOperation = 'source-over';

  // Patch Placeholder Text Backgrounds (Cover existing placeholder text in idcard.png)
  
  // 1. NAME patch background gradient (covering old YOUR NAME text at Y: 735..792)
  const nameGrad = ctx.createLinearGradient(66, 735, 66, 792);
  nameGrad.addColorStop(0, '#120924');
  nameGrad.addColorStop(1, '#0b081c');
  ctx.fillStyle = nameGrad;
  ctx.fillRect(66, 735, 420, 56);

  // 2. STACK patch background gradient (covering old Your Stack / Role text at Y: 855..905)
  const stackGrad = ctx.createLinearGradient(66, 855, 66, 905);
  stackGrad.addColorStop(0, '#09081c');
  stackGrad.addColorStop(1, '#050716');
  ctx.fillStyle = stackGrad;
  ctx.fillRect(66, 855, 420, 50);

  // 3. BUILDER TITLE Pill Box patch (covering old pill box at Y: 945..1022)
  ctx.fillStyle = '#050716';
  ctx.fillRect(66, 945, 420, 78);

  // Read Inputs
  const nameVal = document.getElementById('nameInput').value.trim() || 'Alex Rivera';
  const stackVal = document.getElementById('stackInput').value.trim() || 'Full Stack & AI Architect';

  // Render Name Text at exact Y = 762
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  let nameFontSize = 38;
  if (nameVal.length > 16) nameFontSize = 30;
  if (nameVal.length > 22) nameFontSize = 24;
  ctx.font = `900 ${nameFontSize}px Inter, sans-serif`;
  ctx.fillText(nameVal.toUpperCase(), 72, 762);

  // Render Stack / Role Text at exact Y = 880
  ctx.fillStyle = '#2DD4FF';
  let stackFontSize = 24;
  if (stackVal.length > 25) stackFontSize = 19;
  ctx.font = `600 ${stackFontSize}px Inter, sans-serif`;
  ctx.fillText(stackVal, 72, 880);

  // Render Builder Title Pill Box (Centered at X: 70..480, Y: 952..1016)
  const pillX = 70;
  const pillY = 952;
  const pillW = 410;
  const pillH = 64;

  // Draw Gradient Pill
  const pillGrad = ctx.createLinearGradient(pillX, pillY, pillX + pillW, pillY);
  pillGrad.addColorStop(0, '#FF8A00');
  pillGrad.addColorStop(1, '#FF2E88');

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 32);
  ctx.fillStyle = pillGrad;
  ctx.fill();
  ctx.restore();

  // Draw Title Text inside Pill
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 22px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`★  ${currentPassTitle.toUpperCase()}`, pillX + pillW / 2, pillY + pillH / 2 + 1);
}

// Generate Profile Frame Canvas (1080 x 1080)
async function generateProfileFrame() {
  const canvas = document.getElementById('resultCanvas');
  const ctx = canvas.getContext('2d');

  canvas.width = 1080;
  canvas.height = 1080;

  // Crop Face
  const croppedCanvas = cropFace(uploadedImageElement, detectedFaceBox);

  // Draw cropped photo fullscreen on 1080x1080 canvas
  ctx.drawImage(croppedCanvas, 0, 0, 1080, 1080);

  // Load Frame Overlay
  const frameImg = new Image();
  frameImg.src = 'assets/frame.png';
  await new Promise(r => frameImg.onload = r);

  // Draw Frame Overlay on top
  ctx.drawImage(frameImg, 0, 0, 1080, 1080);
}

// Judge Extra Feature: Stage Reveal Animation & Toast Notification
function showPreview() {
  const canvas = document.getElementById('resultCanvas');
  const previewSec = document.getElementById('previewSection');
  const toast = document.getElementById('toast');

  // Trigger Canvas Fade-In & Scale
  canvas.classList.add('canvas-visible');

  // Show Toast for 2 seconds
  toast.classList.add('toast-show');
  setTimeout(() => {
    toast.classList.remove('toast-show');
  }, 2500);

  // Auto Scroll down to preview
  previewSec.scrollIntoView({ behavior: 'smooth' });
}

// Download PNG High Quality
function downloadPNG() {
  const canvas = document.getElementById('resultCanvas');
  const link = document.createElement('a');
  const filename = currentMode === 'pass' ? 'HackerHouseGoa_BuilderPass.png' : 'HackerHouseGoa_ProfileFrame.png';

  link.download = filename;
  link.href = canvas.toDataURL('image/png', 1.0);
  link.click();
}

// Share to X (Twitter)
function shareToX() {
  const tweetText = encodeURIComponent("I'm officially heading to Hacker House Goa 2026! 🌴⚡ #FrameInGoa");
  const url = `https://twitter.com/intent/tweet?text=${tweetText}`;
  window.open(url, '_blank');
}

// Reset Form
function resetForm() {
  const previewSec = document.getElementById('previewSection');
  const canvas = document.getElementById('resultCanvas');
  
  canvas.classList.remove('canvas-visible');
  previewSec.style.display = 'none';
  currentPassTitle = generateBuilderTitle();
  document.getElementById('generator').scrollIntoView({ behavior: 'smooth' });
}
