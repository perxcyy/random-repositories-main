import { db, collection, addDoc, serverTimestamp, query, orderBy, onSnapshot } from "./firebase.js";

/* =================================
   LIGHT AND DARK MODE
================================= */

const themeToggle = document.getElementById('themeToggle');

const savedTheme = localStorage.getItem('theme');

if (savedTheme !== 'light') {
  document.body.classList.add('dark');
  themeToggle.textContent = '☀';
} else {
  themeToggle.textContent = '☾';
}

themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');

  const isDark = document.body.classList.contains('dark');

  themeToggle.textContent = isDark ? '☀' : '☾';

  localStorage.setItem(
    'theme',
    isDark ? 'dark' : 'light'
  );
});


/* =================================
   SEARCH MESSAGES
================================= */

const searchInput = document.getElementById('search');
const notesContainer = document.getElementById('notes');

function formatMessageDate(value) {
  const date = value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

function createNoteCard(messageText, songText = '', previewUrl = '', signoffText = '', createdAt = '') {
  const note = document.createElement('article');
  const content = document.createElement('div');
  const message = document.createElement('p');

  note.className = 'note';
  note.tabIndex = 0;
  note.setAttribute('role', 'button');
  note.setAttribute('aria-haspopup', 'dialog');
  note.dataset.previewUrl = previewUrl;
  message.className = 'message';
  message.textContent = messageText;
  content.append(message);
  note.append(content);

  if (songText) {
    const song = document.createElement('div');
    song.className = 'song';
    song.textContent = songText;
    note.append(song);
  }

  if (signoffText) {
    const signoff = document.createElement('div');
    signoff.className = 'sign-off';
    signoff.textContent = signoffText;
    note.append(signoff);
  }

  const formattedDate = formatMessageDate(createdAt);
  if (formattedDate) {
    const timestamp = document.createElement('time');
    timestamp.className = 'note-time';
    timestamp.dateTime = createdAt?.toDate ? createdAt.toDate().toISOString() : new Date(createdAt).toISOString();
    timestamp.textContent = formattedDate;
    note.append(timestamp);
  }

  return note;
}

const notesPerRow = 3;

function createCarouselRow(rowNotes, prepend = false) {
  const row = document.createElement('div');
  const track = document.createElement('div');
  const group = document.createElement('div');
  const duplicateGroup = document.createElement('div');

  row.className = 'carousel-row';
  track.className = 'carousel-track';
  group.className = 'carousel-group';
  duplicateGroup.className = 'carousel-group';
  duplicateGroup.setAttribute('aria-hidden', 'true');

  rowNotes.forEach(note => {
    group.append(note);
    duplicateGroup.append(note.cloneNode(true));
  });

  track.append(group, duplicateGroup);
  row.append(track);
  if (prepend) {
    notesContainer.prepend(row);
  } else {
    notesContainer.append(row);
  }
}

onSnapshot(
  query(collection(db, 'messages'), orderBy('createdAt', 'desc')),
  snapshot => {
    notesContainer.replaceChildren();
    const notes = snapshot.docs
      .map(document => document.data())
      .filter(message => typeof message.message === 'string' && message.message.trim())
      .map(message => createNoteCard(
        message.message,
        message.song || '',
        message.previewUrl || '',
        message.signoff || '',
        message.createdAt
      ));

    for (let index = 0; index < notes.length; index += notesPerRow) {
      createCarouselRow(notes.slice(index, index + notesPerRow));
    }

    applyMessageSearch(searchInput.value);
  },
  error => console.error('Unable to load messages from Firestore:', error)
);

function applyMessageSearch(queryText) {
  const searchTerm = queryText.toLowerCase().trim();
  notesContainer.querySelectorAll('.note').forEach(note => {
    note.style.display = note.textContent.toLowerCase().includes(searchTerm) ? '' : 'none';
  });
}

searchInput.addEventListener('input', (event) => {
  applyMessageSearch(event.target.value);
});

const messageDialog = document.getElementById('messageDialog');
const messageForm = document.getElementById('messageForm');
const songSearch = document.getElementById('songSearch');
const songResults = document.getElementById('songResults');
const selectedSong = document.getElementById('selectedSong');
const selectedSongPreview = document.getElementById('selectedSongPreview');
const selectedSongLabel = document.getElementById('selectedSongLabel');
const songPicker = document.getElementById('songPicker');
const clearSong = document.getElementById('clearSong');
let songSearchTimeout;
let songSearchController;

document.querySelectorAll('a[href="#write"]').forEach(trigger => {
  trigger.addEventListener('click', event => {
    event.preventDefault();
    messageDialog.showModal();
  });
});

if (window.location.hash === '#write') {
  messageDialog.showModal();
}

document.getElementById('closeDialog').addEventListener('click', () => {
  messageDialog.close();
});

messageDialog.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    event.preventDefault();
    messageDialog.close();
  }
});

messageDialog.addEventListener('click', event => {
  if (event.target === messageDialog) {
    messageDialog.close();
  }
});

document.getElementById('openSongPicker').addEventListener('click', event => {
  const isExpanded = event.currentTarget.getAttribute('aria-expanded') === 'true';
  event.currentTarget.setAttribute('aria-expanded', String(!isExpanded));
  songPicker.hidden = isExpanded;

  if (!isExpanded) songSearch.focus();
});

songSearch.addEventListener('input', () => {
  window.clearTimeout(songSearchTimeout);
  if (songSearchController) songSearchController.abort();

  const query = songSearch.value.trim();
  if (query.length < 2) {
    songResults.textContent = query ? 'Type at least 2 characters to search.' : 'Search for a song or artist.';
    return;
  }

  songResults.textContent = 'Searching...';
  songSearchTimeout = window.setTimeout(async () => {
    songSearchController = new AbortController();

    try {
      const response = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=8`, {
        signal: songSearchController.signal
      });
      if (!response.ok) throw new Error('Song search unavailable');

      const data = await response.json();
      songResults.replaceChildren();

      if (!data.results.length) {
        songResults.textContent = 'No songs found. Try another search.';
        return;
      }

      data.results.forEach(track => {
        const result = document.createElement('button');
        const details = document.createElement('span');
        const title = document.createElement('strong');
        const artist = document.createElement('span');

        result.className = 'song-result';
        result.type = 'button';
        details.className = 'song-result-details';
        title.textContent = track.trackName;
        artist.textContent = track.artistName;
        details.append(title, artist);
        result.append(details);

        if (track.artworkUrl60) {
          const artwork = document.createElement('img');
          artwork.src = track.artworkUrl60;
          artwork.alt = '';
          artwork.width = 44;
          artwork.height = 44;
          result.prepend(artwork);
        }

        result.addEventListener('click', () => {
          selectedSong.value = `${track.trackName} - ${track.artistName}`;
          selectedSongPreview.value = track.previewUrl || '';
          selectedSongLabel.textContent = selectedSong.value;
          clearSong.hidden = false;
          songPicker.hidden = true;
          document.getElementById('openSongPicker').setAttribute('aria-expanded', 'false');
        });

        songResults.append(result);
      });
    } catch (error) {
      if (error.name !== 'AbortError') {
        songResults.textContent = 'Song search is unavailable right now. Please try again.';
      }
    }
  }, 300);
});

clearSong.addEventListener('click', () => {
  selectedSong.value = '';
  selectedSongPreview.value = '';
  selectedSongLabel.textContent = 'No song selected';
  clearSong.hidden = true;
});

messageForm.addEventListener('submit', async event => {
  event.preventDefault();

  const formData = new FormData(messageForm);
  const text = formData.get('message');
  const song = formData.get('song');
  const previewUrl = formData.get('previewUrl');
  const signoff = formData.get('signoff');
  const payload = {
    message: text.trim(),
    createdAt: serverTimestamp()
  };

  if (song) payload.song = song;
  if (previewUrl) payload.previewUrl = previewUrl;
  if (signoff) payload.signoff = signoff;

  try {
    await addDoc(collection(db, 'messages'), payload);
  } catch (error) {
    console.error('Unable to save message to Firestore:', error);
    window.alert('Your message could not be sent. Please try again.');
    return;
  }

  searchInput.value = '';

  messageForm.reset();
  selectedSongLabel.textContent = 'No song selected';
  clearSong.hidden = true;
  songPicker.hidden = true;
  songSearch.value = '';
  songResults.textContent = 'Search for a song or artist.';
  document.getElementById('openSongPicker').setAttribute('aria-expanded', 'false');
  messageDialog.close();
  notesContainer.firstElementChild.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
