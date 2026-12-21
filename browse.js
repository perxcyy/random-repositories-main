import { db, collection, query, orderBy, onSnapshot } from './firebase.js';

const browseThemeToggle = document.getElementById('themeToggle');
const browseSearch = document.getElementById('browseSearch');
const allMessages = document.getElementById('allMessages');

if (localStorage.getItem('theme') !== 'light') {
  document.body.classList.add('dark');
  browseThemeToggle.textContent = '☀';
} else {
  browseThemeToggle.textContent = '☾';
}

browseThemeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  browseThemeToggle.textContent = isDark ? '☀' : '☾';
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
});

function formatMessageDate(value) {
  const date = value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

onSnapshot(
  query(collection(db, 'messages'), orderBy('createdAt', 'desc')),
  snapshot => {
    allMessages.replaceChildren();

    snapshot.docs.forEach(docSnap => {
      const entry = docSnap.data();
      if (typeof entry.message !== 'string' || !entry.message.trim()) return;

      const note = document.createElement('article');
      const content = document.createElement('div');
      const message = document.createElement('p');

      note.className = 'note';
      note.tabIndex = 0;
      note.setAttribute('role', 'button');
      note.setAttribute('aria-haspopup', 'dialog');
      note.dataset.previewUrl = typeof entry.previewUrl === 'string' ? entry.previewUrl : '';
      note.dataset.songTitle = typeof entry.songTitle === 'string' ? entry.songTitle : '';
      note.dataset.songArtist = typeof entry.songArtist === 'string' ? entry.songArtist : '';
      note.dataset.artworkUrl = typeof entry.artworkUrl === 'string' ? entry.artworkUrl : '';
      note.dataset.trackUrl = typeof entry.trackUrl === 'string' ? entry.trackUrl : '';
      message.className = 'message';
      message.textContent = entry.message;
      content.append(message);
      note.append(content);

      if (typeof entry.song === 'string' && entry.song.trim()) {
        const song = document.createElement('div');
        song.className = 'song';
        song.textContent = entry.song;
        note.append(song);
      }

      if (typeof entry.signoff === 'string' && entry.signoff.trim()) {
        const signoff = document.createElement('div');
        signoff.className = 'sign-off';
        signoff.textContent = entry.signoff;
        note.append(signoff);
      }

      const timestampValue = entry.createdAt?.toDate ? entry.createdAt.toDate().toISOString() : '';
      const formattedDate = formatMessageDate(entry.createdAt);
      if (formattedDate) {
        const timestamp = document.createElement('time');
        timestamp.className = 'note-time';
        timestamp.dateTime = timestampValue;
        timestamp.textContent = formattedDate;
        note.append(timestamp);
      }

      allMessages.append(note);
    });

    applyBrowseSearch(browseSearch.value);
  },
  error => console.error('Unable to load messages from Firestore:', error)
);

function applyBrowseSearch(value) {
  const searchTerm = value.toLowerCase().trim();
  allMessages.querySelectorAll('.note').forEach(note => {
    note.hidden = !note.textContent.toLowerCase().includes(searchTerm);
  });
}

browseSearch.addEventListener('input', event => applyBrowseSearch(event.target.value));