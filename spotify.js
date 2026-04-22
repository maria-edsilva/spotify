
let db;
let songs = [];
let currentSong = null;
let audio = new Audio();
let isPlaying = false;
let currentIndex = 0;
let isShuffle = false;
let isRepeat = false;

const firebaseConfig = {
  apiKey: "AIzaSyCDATuuEKhwuOSy2-5pLVGM6BDLYWto4oo",
  authDomain: "spotify-1404.firebaseapp.com",
  databaseURL: "https://spotify-1404-default-rtdb.firebaseio.com",
  projectId: "spotify-1404",
  storageBucket: "spotify-1404.firebasestorage.app",
  messagingSenderId: "624992576866",
  appId: "1:624992576866:web:ce6cdb33eb73f482ed783b",
  measurementId: "G-6ZTSJLZ0KB"
};

// 
async function initFirebase() {
    try {
        const app = window.firebase.initializeApp(firebaseConfig);
        db = window.firebase.getFirestore(app);
        console.log(' Firebase conectado!');
        await loadSongsFromFirestore();
    } catch (error) {
        console.error(' Erro ao conectar Firebase:', error);
        alert('Erro ao conectar com o banco de dados. Usando modo offline.');
        loadSongsFromStorage();
    }
}

// 
async function loadSongsFromFirestore() {
    try {
        const querySnapshot = await window.firebase.getDocs(window.firebase.collection(db, "musicas"));
        songs = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
        displaySongs(songs);
        updateStats();
        console.log(` ${songs.length} músicas carregadas do Firebase!`);
    } catch (error) {
        console.error('Erro ao carregar músicas:', error);
    }
}

async function saveSongToFirestore(songData) {
    try {
        const newSong = {
            id: Date.now().toString(),
            songName: songData.songName,
            artist: songData.artist,
            imageUrl: songData.imageUrl || `https://picsum.photos/200/200?random=${Date.now()}`,
            audioUrl: songData.audioUrl,
            createdAt: new Date().toISOString()
        };
        
        await window.firebase.addDoc(window.firebase.collection(db, "musicas"), newSong);
        await loadSongsFromFirestore();
        alert(' Música salva no Firebase!');
    } catch (error) {
        console.error('Erro ao salvar:', error);
        alert(' Erro ao salvar música');
    }
}

async function updateSongInFirestore(songId, updatedData) {
    try {
        const songRef = window.firebase.doc(db, "musicas", songId);
        await window.firebase.updateDoc(songRef, updatedData);
        await loadSongsFromFirestore();
        alert(' Música atualizada no Firebase!');
        
        if (currentSong && currentSong.id === songId) {
            currentSong = { ...currentSong, ...updatedData };
            updateNowPlaying(currentSong);
        }
    } catch (error) {
        console.error('Erro ao atualizar:', error);
        alert(' Erro ao atualizar música');
    }
}

async function deleteSongFromFirestore(songId) {
    try {
        await window.firebase.deleteDoc(window.firebase.doc(db, "musicas", songId));
        await loadSongsFromFirestore();
        
        if (currentSong && currentSong.id === songId) {
            stopSong();
        }
        alert(' Música excluída do Firebase!');
    } catch (error) {
        console.error('Erro ao excluir:', error);
        alert(' Erro ao excluir música');
    }
}

//
function loadSongsFromStorage() {
    const storedSongs = localStorage.getItem('spotify_songs');
    if (storedSongs) {
        songs = JSON.parse(storedSongs);
        displaySongs(songs);
        updateStats();
    }
}

function saveSongsToStorage(songs) {
    localStorage.setItem('spotify_songs', JSON.stringify(songs));
}

//
const songsContainer = document.getElementById('songsContainer');
const modal = document.getElementById('musicModal');
const musicForm = document.getElementById('musicForm');
const addMusicBtn = document.getElementById('addMusicBtn');
const closeBtn = document.querySelector('.close');
const searchInput = document.getElementById('searchInput');
const playBtn = document.getElementById('play');
const progressBar = document.getElementById('progressBar');
const prevBtn = document.getElementById('backward');
const nextBtn = document.getElementById('forward');
const shuffleBtn = document.getElementById('shuffle');
const repeatBtn = document.getElementById('repeat');
const totalSongsSpan = document.getElementById('totalSongs');
const totalArtistsSpan = document.getElementById('totalArtists');

// 
function addSong(songData) {
    if (db) {
        saveSongToFirestore(songData);
    } else {
        // 
        const newSong = {
            id: Date.now().toString(),
            ...songData,
            imageUrl: songData.imageUrl || `https://picsum.photos/200/200?random=${Date.now()}`
        };
        songs.unshift(newSong);
        saveSongsToStorage(songs);
        displaySongs(songs);
        updateStats();
        alert(' Música adicionada!');
    }
}

function updateSong(songId, updatedData) {
    if (db) {
        updateSongInFirestore(songId, updatedData);
    } else {
        const index = songs.findIndex(s => s.id == songId);
        if (index !== -1) {
            songs[index] = { ...songs[index], ...updatedData };
            saveSongsToStorage(songs);
            displaySongs(songs);
            updateStats();
        }
    }
}

function deleteSong(songId) {
    if (confirm(' Tem certeza que deseja excluir esta música?')) {
        if (db) {
            deleteSongFromFirestore(songId);
        } else {
            const index = songs.findIndex(s => s.id == songId);
            if (index !== -1) {
                songs.splice(index, 1);
                saveSongsToStorage(songs);
                displaySongs(songs);
                updateStats();
                
                if (currentSong && currentSong.id == songId) {
                    stopSong();
                }
                alert(' Música excluída!');
            }
        }
    }
}

function displaySongs(songsToShow) {
    if (!songsContainer) return;
    
    if (songsToShow.length === 0) {
        songsContainer.innerHTML = '<div style="text-align: center; padding: 2rem; color: #888;">Nenhuma música encontrada. Clique em "Adicionar Música" para começar!</div>';
        return;
    }
    
    songsContainer.innerHTML = songsToShow.map(song => `
        <div class="music-card" data-id="${song.id}">
            <img src="${song.imageUrl}" alt="${song.songName}" onerror="this.src='https://picsum.photos/200/200?random=1'">
            <div class="music-play-btn">
                <i class="play-song-btn fa-solid fa-circle-play" data-id="${song.id}"></i>
            </div>
            <div class="img-title">${escapeHtml(song.songName)}</div>
            <div class="img-description">${escapeHtml(song.artist)}</div>
            <div class="card-buttons">
                <button class="edit-btn" data-id="${song.id}"><i class="fa-solid fa-edit"></i> Editar</button>
                <button class="delete-btn" data-id="${song.id}"><i class="fa-solid fa-trash"></i> Excluir</button>
            </div>
        </div>
    `).join('');
    
    attachCardEvents();
}

//
function attachCardEvents() {
    document.querySelectorAll('.play-song-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const songId = btn.dataset.id;
            const song = songs.find(s => s.id === songId);
            if (song) playSong(song);
        });
    });
    
    document.querySelectorAll('.edit-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const songId = btn.dataset.id;
            const song = songs.find(s => s.id === songId);
            if (song) openEditModal(song);
        });
    });
    
    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const songId = btn.dataset.id;
            deleteSong(songId);
        });
    });
}

function updateStats() {
    const uniqueArtists = [...new Set(songs.map(s => s.artist))];
    
   
    if (!totalSongsSpan) {
        const statsDiv = document.createElement('div');
        statsDiv.innerHTML = `
            <span id="totalSongs" style="color: #b3b3b3; font-size: 14px;"></span>
            <span id="totalArtists" style="color: #b3b3b3; font-size: 14px; margin-left: 20px;"></span>
        `;
        document.querySelector('.music-section h2').parentNode.appendChild(statsDiv);
    }
    
    document.getElementById('totalSongs').textContent = `Total: ${songs.length}`;
    document.getElementById('totalArtists').textContent = `${uniqueArtists.length} artistas`;
}

// 
function playSong(song) {
    if (currentSong && currentSong.id === song.id && !audio.paused) {
        audio.pause();
        isPlaying = false;
        updatePlayButton();
        return;
    }
    
    audio.src = song.audioUrl;
    audio.load();
    audio.play().catch(e => {
        console.error('Erro ao tocar:', e);
        alert('Erro ao tocar a música. Verifique se a URL do áudio é válida.');
    });
    
    currentSong = song;
    currentIndex = songs.findIndex(s => s.id === song.id);
    isPlaying = true;
    
    updateNowPlaying(song);
    updatePlayButton();
}

function updateNowPlaying(song) {
    document.getElementById('nowPlayingImg').src = song.imageUrl;
    document.getElementById('nowPlayingTitle').innerText = song.songName;
    document.getElementById('nowPlayingArtist').innerText = song.artist;
}

function updatePlayButton() {
    if (isPlaying) {
        playBtn.classList.remove('fa-circle-play');
        playBtn.classList.add('fa-circle-pause');
    } else {
        playBtn.classList.remove('fa-circle-pause');
        playBtn.classList.add('fa-circle-play');
    }
}

function stopSong() {
    audio.pause();
    isPlaying = false;
    currentSong = null;
    updatePlayButton();
    document.getElementById('nowPlayingTitle').innerText = 'Selecione uma música';
    document.getElementById('nowPlayingArtist').innerText = '-';
}

function playNext() {
    if (songs.length === 0) return;
    
    if (isRepeat && currentSong) {
        playSong(currentSong);
        return;
    }
    
    let nextIndex;
    if (isShuffle) {
        nextIndex = Math.floor(Math.random() * songs.length);
    } else {
        nextIndex = (currentIndex + 1) % songs.length;
    }
    
    if (songs[nextIndex]) {
        playSong(songs[nextIndex]);
    }
}

function playPrevious() {
    if (songs.length === 0) return;
    
    let prevIndex = currentIndex - 1;
    if (prevIndex < 0) prevIndex = songs.length - 1;
    
    if (songs[prevIndex]) {
        playSong(songs[prevIndex]);
    }
}

function openAddModal() {
    document.getElementById('modalTitle').innerText = 'Adicionar Nova Música';
    document.getElementById('musicId').value = '';
    musicForm.reset();
    modal.style.display = 'block';
}

function openEditModal(song) {
    document.getElementById('modalTitle').innerText = 'Editar Música';
    document.getElementById('musicId').value = song.id;
    document.getElementById('songName').value = song.songName;
    document.getElementById('artist').value = song.artist;
    document.getElementById('imageUrl').value = song.imageUrl || '';
    document.getElementById('audioUrl').value = song.audioUrl;
    modal.style.display = 'block';
}

function closeModal() {
    modal.style.display = 'none';
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}


//
playBtn.addEventListener('click', () => {
    if (!currentSong && songs.length > 0) {
        playSong(songs[0]);
    } else if (currentSong) {
        if (audio.paused) {
            audio.play();
            isPlaying = true;
        } else {
            audio.pause();
            isPlaying = false;
        }
        updatePlayButton();
    }
});

nextBtn.addEventListener('click', playNext);
prevBtn.addEventListener('click', playPrevious);

shuffleBtn.addEventListener('click', () => {
    isShuffle = !isShuffle;
    shuffleBtn.classList.toggle('active', isShuffle);
});

repeatBtn.addEventListener('click', () => {
    isRepeat = !isRepeat;
    repeatBtn.classList.toggle('active', isRepeat);
});

audio.addEventListener('timeupdate', () => {
    if (audio.duration) {
        const progress = (audio.currentTime / audio.duration) * 100;
        progressBar.value = progress;
    }
});

progressBar.addEventListener('input', function() {
    if (audio.duration) {
        const time = (this.value * audio.duration) / 100;
        audio.currentTime = time;
    }
});

audio.addEventListener('ended', () => {
    playNext();
});

searchInput.addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    const filtered = songs.filter(song => 
        song.songName.toLowerCase().includes(searchTerm) ||
        song.artist.toLowerCase().includes(searchTerm)
    );
    displaySongs(filtered);
});

addMusicBtn.addEventListener('click', openAddModal);
closeBtn.addEventListener('click', closeModal);
window.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
});

musicForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const songData = {
        songName: document.getElementById('songName').value,
        artist: document.getElementById('artist').value,
        imageUrl: document.getElementById('imageUrl').value,
        audioUrl: document.getElementById('audioUrl').value
    };
    
    const songId = document.getElementById('musicId').value;
    
    if (songId) {
        updateSong(songId, songData);
    } else {
        addSong(songData);
    }
    closeModal();
});


window.addEventListener('load', async () => {
    await initFirebase();
    console.log(' Spotify Clone com Firebase pronto!');
    console.log(' Suas músicas agora ficam salvas na nuvem!');
});