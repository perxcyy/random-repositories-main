import { db, doc } from './firebase.js?v=20261221-landing';
import { attachEngagement } from './social.js?v=20261222-message-interactions';

const messageReader = document.getElementById('messageReader');
const readerMessage = document.getElementById('readerMessage');
const readerMusicPlayer = document.getElementById('readerMusicPlayer');
const readerArtwork = document.getElementById('readerArtwork');
const readerTrackTitle = document.getElementById('readerTrackTitle');
const readerTrackArtist = document.getElementById('readerTrackArtist');
const readerTrackLink = document.getElementById('readerTrackLink');
const readerPlay = document.getElementById('readerPlay');
const readerProgress = document.getElementById('readerProgress');
const readerProgressContainer = document.getElementById('readerProgressContainer');
const readerCurrentTime = document.getElementById('readerCurrentTime');
const readerDuration = document.getElementById('readerDuration');
const readerAudioError = document.getElementById('readerAudioError');
const readerSignoff = document.getElementById('readerSignoff');
const readerTime = document.getElementById('readerTime');
const readerAudio = document.getElementById('readerAudio');
const readerNote = readerMessage.closest('.reader-note');
const readerEngagement = document.getElementById('readerEngagement');
let readerTypingTimer;
let readerEngagementCleanup = null;

function formatSongTime(seconds) {
  const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(safeSeconds / 60)}:${String(safeSeconds % 60).padStart(2, '0')}`;
}

function updateAudioProgress() {
  if (!Number.isFinite(readerAudio.duration)) return;
  readerProgress.max = String(readerAudio.duration);
  readerProgress.value = String(readerAudio.currentTime);
  readerCurrentTime.textContent = formatSongTime(readerAudio.currentTime);
  readerDuration.textContent = formatSongTime(readerAudio.duration);
}

function openMessageReader(note) {
  const message = note.querySelector('.message')?.textContent.trim();
  if (!message) return;

  const song = note.querySelector('.song')?.textContent.trim() || '';
  const signoff = note.querySelector('.sign-off')?.textContent.trim() || '';
  const timestamp = note.querySelector('.note-time');
  const previewUrl = note.dataset.previewUrl || '';
  const songSeparator = song.lastIndexOf(' - ');
  const title = note.dataset.songTitle || (songSeparator >= 0 ? song.slice(0, songSeparator) : song);
  const artist = note.dataset.songArtist || (songSeparator >= 0 ? song.slice(songSeparator + 3) : '');
  const artworkUrl = note.dataset.artworkUrl || '';
  const trackUrl = `https://open.spotify.com/search/${encodeURIComponent(`${title} ${artist}`.trim())}`;

  if (readerEngagementCleanup) readerEngagementCleanup();
  readerEngagementCleanup = null;
  readerEngagement.replaceChildren();
  if (note.dataset.postPath) {
    readerEngagementCleanup = attachEngagement(
      readerEngagement,
      doc(db, note.dataset.postPath),
      {
        allowTextComments: note.dataset.allowTextComments !== 'false',
        allowMusicComments: note.dataset.allowMusicComments === 'true'
      },
      { showCounts: true, autoOpenReplies: true }
    );
  }

  window.clearInterval(readerTypingTimer);
  readerMessage.textContent = '';
  readerTrackTitle.textContent = title;
  readerTrackArtist.textContent = artist;
  readerAudioError.hidden = true;
  readerAudioError.textContent = '';
  readerTrackLink.href = trackUrl || '#';
  readerTrackLink.hidden = !trackUrl;
  readerArtwork.hidden = !artworkUrl;
  readerArtwork.alt = artworkUrl ? `${title} album artwork` : '';
  if (artworkUrl) {
    readerArtwork.src = artworkUrl;
  } else {
    readerArtwork.removeAttribute('src');
  }
  readerMusicPlayer.hidden = !(song && (previewUrl || trackUrl));
  readerPlay.hidden = !previewUrl;
  readerProgressContainer.hidden = !previewUrl;
  readerSignoff.textContent = signoff;
  readerSignoff.hidden = !signoff;
  readerTime.textContent = timestamp?.textContent || '';
  readerTime.dateTime = timestamp?.dateTime || '';
  readerTime.hidden = !timestamp;
  readerAudio.pause();
  readerAudio.removeAttribute('src');
  readerAudio.onloadedmetadata = null;
  readerPlay.textContent = '▶';
  readerPlay.setAttribute('aria-label', 'Play song');

  if (!messageReader.open) messageReader.showModal();

  if (previewUrl && song) {
    readerAudio.src = previewUrl;
    readerAudio.onloadedmetadata = () => {
      readerAudio.currentTime = 0;
      updateAudioProgress();
      readerAudioError.hidden = true;
      readerAudio.play().catch(error => console.error('Unable to play song:', error));
    };
    readerAudio.load();
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    readerMessage.textContent = message;
    readerNote.scrollTop = readerNote.scrollHeight;
    return;
  }

  let characterIndex = 0;
  readerTypingTimer = window.setInterval(() => {
    readerMessage.textContent += message.charAt(characterIndex);
    characterIndex += 1;
    readerNote.scrollTop = readerNote.scrollHeight;

    if (characterIndex >= message.length) {
      window.clearInterval(readerTypingTimer);
    }
  }, 20);
}

document.querySelectorAll('.note').forEach(note => {
  note.tabIndex = 0;
  note.setAttribute('role', 'button');
  note.setAttribute('aria-haspopup', 'dialog');
});

document.addEventListener('click', event => {
  const target = event.target?.closest?.('*');
  if (!target || target.closest('.social-actions, .social-replies, .reply-form, .social-song-row')) return;
  const note = target.closest('.note');
  if (note) openMessageReader(note);
}, true);

document.addEventListener('keydown', event => {
  const target = event.target?.closest?.('*');
  if (target?.closest('.social-actions, .social-replies, .reply-form, .social-song-row')) return;
  const note = target?.closest('.note');
  if (!note || !['Enter', ' '].includes(event.key)) return;

  event.preventDefault();
  openMessageReader(note);
});

readerMusicPlayer.addEventListener('click', event => event.stopPropagation());

readerPlay.addEventListener('click', () => {
  if (readerAudio.paused) {
    readerAudio.play().catch(error => console.error('Unable to play song:', error));
  } else {
    readerAudio.pause();
  }
});

readerProgress.addEventListener('input', () => {
  readerAudio.currentTime = Number(readerProgress.value);
  updateAudioProgress();
});

readerAudio.addEventListener('timeupdate', updateAudioProgress);
readerAudio.addEventListener('play', () => {
  readerPlay.textContent = 'Ⅱ';
  readerPlay.setAttribute('aria-label', 'Pause song');
});
readerAudio.addEventListener('pause', () => {
  readerPlay.textContent = '▶';
  readerPlay.setAttribute('aria-label', 'Play song');
});
readerAudio.addEventListener('ended', () => {
  readerAudio.currentTime = 0;
  readerAudio.play().catch(error => console.error('Unable to replay song:', error));
});
readerAudio.addEventListener('error', () => {
  console.error('Unable to load song audio:', readerAudio.error);
  readerAudioError.textContent = 'This song clip could not be loaded. Please try again later.';
  readerAudioError.hidden = false;
});

readerArtwork.addEventListener('error', () => {
  readerArtwork.hidden = true;
});

readerTrackLink.addEventListener('click', event => event.stopPropagation());

messageReader.addEventListener('click', event => {
  if (event.target === messageReader) messageReader.close();
});

messageReader.addEventListener('close', () => {
  window.clearInterval(readerTypingTimer);
  if (readerEngagementCleanup) readerEngagementCleanup();
  readerEngagementCleanup = null;
  readerEngagement.replaceChildren();
  readerAudio.pause();
  readerAudio.removeAttribute('src');
  readerAudio.onloadedmetadata = null;
});

messageReader.addEventListener('cancel', () => {
  readerAudio.pause();
  readerAudio.onloadedmetadata = null;
});
