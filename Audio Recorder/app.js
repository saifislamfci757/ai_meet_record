// app.js
// Configure
const SIGNALING_SERVER = "http://localhost:3000"; // adjust if remote
const socket = io(SIGNALING_SERVER);

const pcs = {}; // socketId => RTCPeerConnection
const localStreams = {}; // for possible multi-track
let localStream = null;
let mixedStream = null;
let recorder = null;
let chunks = [];

const servers = { // STUN for NAT traversal (modify/add TURN for production)
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" }
  ]
};

const joinBtn = document.getElementById('joinBtn');
const startRecBtn = document.getElementById('startRec');
const stopRecBtn = document.getElementById('stopRec');
const roomIdInput = document.getElementById('roomId');
const statusDiv = document.getElementById('status');

function log(s) {
  console.log(s);
  statusDiv.innerText = s;
}

// --- get local mic
async function getLocalMic() {
  if (localStream) return localStream;
  localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
  return localStream;
}

// --- create peer connection to remote socketId
function createPeerConnection(remoteSocketId, isInitiator) {
  const pc = new RTCPeerConnection(servers);

  // forward ICE to other peer via signaling server
  pc.onicecandidate = (e) => {
    if (!e.candidate) return;
    socket.emit('signal', { to: remoteSocketId, from: socket.id, data: { type: 'ice-candidate', candidate: e.candidate } });
  };

  // when remote track arrives -> we will add it to audio context destination (handled in ontrack)
  pc.ontrack = (e) => {
    log('remote track arrived from ' + remoteSocketId);
    handleRemoteStream(remoteSocketId, e.streams[0]);
  };

  // add local audio track(s)
  getLocalMic().then(stream => {
    stream.getAudioTracks().forEach(track => pc.addTrack(track, stream));
  });

  pcs[remoteSocketId] = pc;
  return pc;
}

// --- handle incoming remote stream: add to AudioContext for mixing
const audioContext = new (window.AudioContext || window.webkitAudioContext)();
const destination = audioContext.createMediaStreamDestination(); // destination.stream will be recorded

function handleRemoteStream(remoteId, stream) {
  try {
    const source = audioContext.createMediaStreamSource(stream);
    source.connect(destination);
    // keep ref if needed
    localStreams[remoteId] = { stream, source };
  } catch (err) {
    console.error('Error handling remote stream', err);
  }
}

// also connect local mic to destination
async function attachLocalToDestination() {
  const loc = await getLocalMic();
  try {
    const localSource = audioContext.createMediaStreamSource(loc);
    localSource.connect(destination);
    localStreams['local'] = { stream: loc, source: localSource };
  } catch (err) {
    console.error(err);
  }
}

// --- signaling handlers
socket.on('connect', () => {
  log('connected to signaling server: ' + socket.id);
});

socket.on('current-users', async ({ others }) => {
  log('current users in room: ' + others.length);
  // create peerconnections and initiate offers to each existing user
  for (const otherId of others) {
    if (otherId === socket.id) continue;
    const pc = createPeerConnection(otherId, true);
    // add local tracks already added in createPeerConnection
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit('signal', { to: otherId, from: socket.id, data: { type: 'offer', sdp: offer.sdp } });
  }
});

socket.on('user-joined', async ({ socketId }) => {
  log('user joined: ' + socketId);
  // wait for them to create offer or we can create answer on incoming offer
  // If we want, pre-create pc
  createPeerConnection(socketId, false);
});

socket.on('user-left', ({ socketId }) => {
  log('user left: ' + socketId);
  if (pcs[socketId]) {
    pcs[socketId].close();
    delete pcs[socketId];
  }
  // remove remote from audio graph
  if (localStreams[socketId]) {
    try { localStreams[socketId].source.disconnect(); } catch (e) { }
    delete localStreams[socketId];
  }
});

socket.on('signal', async ({ from, data }) => {
  // data.type can be offer/answer/ice-candidate
  if (!pcs[from]) createPeerConnection(from, false);
  const pc = pcs[from];

  if (data.type === 'offer') {
    log('Received offer from ' + from);
    await pc.setRemoteDescription({ type: 'offer', sdp: data.sdp });
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    socket.emit('signal', { to: from, from: socket.id, data: { type: 'answer', sdp: answer.sdp } });
  } else if (data.type === 'answer') {
    log('Received answer from ' + from);
    await pc.setRemoteDescription({ type: 'answer', sdp: data.sdp });
  } else if (data.type === 'ice-candidate') {
    try {
      await pc.addIceCandidate(data.candidate);
    } catch (err) {
      console.warn('Error adding ICE candidate', err);
    }
  }
});

// --- UI: Join room
joinBtn.onclick = async () => {
  const roomId = roomIdInput.value.trim();
  if (!roomId) return alert('Provide room id');
  await getLocalMic();
  attachLocalToDestination(); // connect local to mixed destination
  socket.emit('join-room', { roomId, userId: socket.id });
  startRecBtn.disabled = false;
  log('Joined room: ' + roomId);
};

// --- Recording controls
startRecBtn.onclick = () => {
  // the mixedStream is destination.stream
  mixedStream = destination.stream;
  chunks = [];
  recorder = new MediaRecorder(mixedStream, { mimeType: 'audio/webm' });

  recorder.ondataavailable = e => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  recorder.onstart = () => {
    log('Recording started...');
    startRecBtn.disabled = true;
    stopRecBtn.disabled = false;
  };

  recorder.onstop = async () => {
    log('Recording stopped, uploading...');
    const blob = new Blob(chunks, { type: 'audio/webm' });
    const file = new File([blob], `meeting_${Date.now()}.webm`);
    const fd = new FormData();
    fd.append('file', file);

    // Upload to Laravel API (api route)
    try {
      const resp = await fetch('/api/save-audio', {
        method: 'POST',
        body: fd
      });

      const json = await resp.json();
      if (resp.ok) {
        log('Uploaded: ' + (json.path || 'saved'));
        alert('Recording uploaded!');
      } else {
        log('Upload failed: ' + JSON.stringify(json));
        alert('Upload failed: see console.');
      }
    } catch (err) {
      console.error(err);
      alert('Upload error: see console');
    }

    startRecBtn.disabled = false;
    stopRecBtn.disabled = true;
  };

  recorder.start();
};

stopRecBtn.onclick = () => {
  if (recorder && recorder.state !== 'inactive') {
    recorder.stop();
  }
};
