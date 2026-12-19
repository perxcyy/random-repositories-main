
/* =================================
   LIGHT AND DARK MODE
================================= */

const themeToggle = document.getElementById('themeToggle');

const savedTheme = localStorage.getItem('theme');

if (savedTheme === 'dark') {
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
const messageStorageKey = 'unsentMessages';

function readSubmittedMessages() {
  try {
    const messages = JSON.parse(localStorage.getItem(messageStorageKey) || '[]');
    return Array.isArray(messages) ? messages : [];
  } catch {
    return [];
  }
}

function formatMessageDate(value) {
  const date = new Date(value);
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
    timestamp.dateTime = createdAt;
    timestamp.textContent = formattedDate;
    note.append(timestamp);
  }

  return note;
}

readSubmittedMessages().forEach(message => {
  if (typeof message.text === 'string' && message.text.trim()) {
    notesContainer.prepend(createNoteCard(message.text, message.song, message.previewUrl, message.signoff, message.createdAt));
  }
});

const notes = Array.from(notesContainer.querySelectorAll('.note'));
const notesPerRow = 3;

notesContainer.replaceChildren();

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

for (let index = 0; index < notes.length; index += notesPerRow) {
  createCarouselRow(notes.slice(index, index + notesPerRow));
}

searchInput.addEventListener('input', (event) => {
  const query = event.target.value.toLowerCase().trim();

  notesContainer.querySelectorAll('.note').forEach(note => {
    const message = note.textContent.toLowerCase();
    note.style.display = message.includes(query) ? '' : 'none';
  });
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

messageForm.addEventListener('submit', event => {
  event.preventDefault();

  const formData = new FormData(messageForm);
  const submittedMessage = {
    text: formData.get('message').trim(),
    song: formData.get('song').trim(),
    previewUrl: formData.get('previewUrl').trim(),
    signoff: formData.get('signoff').trim(),
    createdAt: new Date().toISOString()
  };
  const submittedMessages = readSubmittedMessages();
  submittedMessages.push(submittedMessage);
  localStorage.setItem(messageStorageKey, JSON.stringify(submittedMessages));

  const note = createNoteCard(submittedMessage.text, submittedMessage.song, submittedMessage.previewUrl, submittedMessage.signoff, submittedMessage.createdAt);
  createCarouselRow([note], true);

  searchInput.value = '';
  notesContainer.querySelectorAll('.note').forEach(item => {
    item.style.display = '';
  });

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
