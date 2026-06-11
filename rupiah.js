const audioUpload = document.getElementById('audio-upload');
const uploadLabel = document.getElementById('upload-label');
const playerContainer = document.getElementById('player-container');
const audioElement = document.getElementById('audio-element');
const deleteBtn = document.getElementById('delete-btn');
const canvas = document.getElementById('graphCanvas');
const ctx = canvas.getContext('2d');
const nilaiKursText = document.getElementById('nilai-kurs');

let audioCtx = null;
let analyser = null;
let source = null;
let animationFrameId = null;

// Mengatur ukuran resolusi canvas internal
function resizeCanvas() {
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Hubungkan Audio ke Analyser (Web Audio API)
function setupAudioContext() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128; // Ukuran data audio (semakin kecil, semakin smooth grafiknya)
        
        source = audioCtx.createMediaElementSource(audioElement);
        source.connect(analyser);
        analyser.connect(audioCtx.destination);
    }
}

// Deteksi Upload File
audioUpload.addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (file) {
        const fileURL = URL.createObjectURL(file);
        audioElement.src = fileURL;

        // Tukar tampilan UI
        uploadLabel.classList.add('hidden');
        playerContainer.classList.remove('hidden');

        setupAudioContext();
        audioElement.play();
        audioCtx.resume();
        
        // Mulai animasi grafik
        drawVisualizer();
    }
});

// Fungsi untuk Menggambar Grafik Naik Turun
function drawVisualizer() {
    animationFrameId = requestAnimationFrame(drawVisualizer);

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    // 1. Ambil rata-rata volume/frekuensi secara keseluruhan (0 sampai 255)
    let totalEnergy = 0;
    for(let i = 0; i < bufferLength; i++) {
        totalEnergy += dataArray[i];
    }
    let averageVolume = totalEnergy / bufferLength; // Nilai berkisar 0 - 255

    // 2. LOGIKA KURS DINAMIS (Rp100 - Rp1.000.000)
    // Kita ubah nilai 0-255 dari audio menjadi skala 100 sampai 1.000.000
    let minRupiah = 100;
    let maxRupiah = 1000000;
    
    // Rumus pemetaan (mapping) linear
    let dinamisKurs = minRupiah + (averageVolume / 255) * (maxRupiah - minRupiah);
    
    // Bulatkan angkanya agar rapi
    dinamisKurs = Math.floor(dinamisKurs);

    // Update teks kurs di layar dengan format mata uang Indonesia
    nilaiKursText.innerText = `${dinamisKurs.toLocaleString('id-ID')},00 Rupiah Indonesia`;

    // Bersihkan canvas setiap frame
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 3. Gambar Garis Horizontal Grid (Garis bantu abu-abu ala Google)
    ctx.strokeStyle = 'rgba(95, 99, 104, 0.2)';
    ctx.lineWidth = 1;
    const gridLines = [0.2, 0.5, 0.8];
    gridLines.forEach(ratio => {
        ctx.beginPath();
        ctx.moveTo(0, canvas.height * ratio);
        ctx.lineTo(canvas.width, canvas.height * ratio);
        ctx.stroke();
    });

    // 4. Membuat Jalur Titik Grafik (Line Chart)
    ctx.beginPath();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#81c995'; // Warna hijau khas Google

    let sliceWidth = canvas.width / (bufferLength - 1);
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
        let audioValue = dataArray[i] / 255; 

        // Memetakan grafik agar naik turunnya lebih dramatis mengikuti perubahan Rp100 ke 1 Juta
        let y = canvas.height - (audioValue * canvas.height * 0.8) - (canvas.height * 0.1);

        if (i === 0) {
            ctx.moveTo(x, y);
        } else {
            // Menggunakan bezier curve halus
            let prevX = x - sliceWidth;
            let prevAudioValue = dataArray[i-1] / 255;
            let prevY = canvas.height - (prevAudioValue * canvas.height * 0.8) - (canvas.height * 0.1);
            
            ctx.bezierCurveTo(prevX + sliceWidth/2, prevY, x - sliceWidth/2, y, x, y);
        }

        x += sliceWidth;
    }
    ctx.stroke();

    // 5. Gambar lingkaran penunjuk terakhir di ujung kanan grafik
    if (bufferLength > 0) {
        let lastAudioValue = dataArray[bufferLength - 1] / 255;
        let lastY = canvas.height - (lastAudioValue * canvas.height * 0.8) - (canvas.height * 0.1);
        
        ctx.beginPath();
        ctx.arc(canvas.width - 2, lastY, 5, 0, 2 * Math.PI);
        ctx.fillStyle = '#81c995';
        ctx.fill();
    }
}
// Tombol X (Delete) diklik untuk menghapus musik
deleteBtn.addEventListener('click', function() {
    // Stop musik dan reset pencarian frame animasi
    audioElement.pause();
    audioElement.src = "";
    cancelAnimationFrame(animationFrameId);

    // Reset teks kurs kembali ke normal
    nilaiKursText.innerText = "17.919,00 Rupiah Indonesia";

    // Bersihkan canvas grafik menjadi kosong
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Reset input file agar file yang sama bisa di-upload ulang jika mau
    audioUpload.value = "";

    // Tukar kembali tampilan UI ke tombol upload semula
    playerContainer.classList.add('hidden');
    uploadLabel.classList.remove('hidden');
});