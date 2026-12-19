const messageReader = document.getElementById('messageReader');
const readerMessage = document.getElementById('readerMessage');
const readerSong = document.getElementById('readerSong');
const readerSignoff = document.getElementById('readerSignoff');
const readerTime = document.getElementById('readerTime');
const readerAudio = document.getElementById('readerAudio');
const readerNote = readerMessage.closest('.reader-note');
let readerTypingTimer;

function openMessageReader(note) {
  const message = note.querySelector('.message')?.textContent.trim();
  if (!message) return;

  const song = note.querySelector('.song')?.textContent.trim() || '';
  const signoff = note.querySelector('.sign-off')?.textContent.trim() || '';
  const timestamp = note.querySelector('.note-time');
  const previewUrl = note.dataset.previewUrl || '';
  window.clearInterval(readerTypingTimer);
  readerMessage.textContent = '';
  readerSong.textContent = song;
  readerSong.hidden = !song;
  readerSignoff.textContent = signoff;
  readerSignoff.hidden = !signoff;
  readerTime.textContent = timestamp?.textContent || '';
  readerTime.dateTime = timestamp?.dateTime || '';
  readerTime.hidden = !timestamp;
  readerAudio.pause();
  readerAudio.removeAttribute('src');

  if (!messageReader.open) messageReader.showModal();

  if (previewUrl && song) {
    readerAudio.src = previewUrl;
    readerAudio.load();
    readerAudio.play().catch(() => {});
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
  const note = event.target.closest('.note');
  if (note) openMessageReader(note);
});

document.addEventListener('keydown', event => {
  const note = event.target.closest?.('.note');
  if (!note || !['Enter', ' '].includes(event.key)) return;

  event.preventDefault();
  openMessageReader(note);
});

messageReader.addEventListener('click', () => {
  messageReader.close();
});

messageReader.addEventListener('close', () => {
  window.clearInterval(readerTypingTimer);
  readerAudio.pause();
  readerAudio.removeAttribute('src');
});

messageReader.addEventListener('cancel', () => {
  readerAudio.pause();
});