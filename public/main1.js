

const socket = io({ autoConnect: false });
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const cdWidth = 240;
const cdHeight = 360;
const cards = new Image();
const back = new Image();

let room;
let hand = [];
let turn;

let web3;
let contractInstance;
let playerName;

const ownerPrivateKey = '99ab8479dbddc1d8e5436d03bf6f578b35b759f58a174d31d9cddd9cbe511712';
const ownerAddress = '0xcf8f8d9e3aa3b814857e205de92830b6722197ee';
const unoGameAddress = '0x678f3ea126F346699Ac7C51c6344fbb292b72F32';
const SEPOLIA_RPC_URL = 'https://sepolia.infura.io/v3/ad082dee7a6a41f2b3da5feed41c2eea';

const unoGameABI = [  
  {
         "inputs": [
        {
          "internalType": "uint256",
          "name": "_platformFeePercentage",
          "type": "uint256"
        }
      ],
      "stateMutability": "nonpayable",
      "type": "constructor"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "address",
          "name": "player",
          "type": "address"
        },
        {
          "indexed": false,
          "internalType": "uint256",
          "name": "amount",
          "type": "uint256"
        }
      ],
      "name": "BetPlaced",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "address",
          "name": "winner",
          "type": "address"
        },
        {
          "indexed": false,
          "internalType": "uint256",
          "name": "reward",
          "type": "uint256"
        }
      ],
      "name": "GameEnded",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [],
      "name": "GameStarted",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": false,
          "internalType": "uint256",
          "name": "fee",
          "type": "uint256"
        }
      ],
      "name": "PlatformFeePaid",
      "type": "event"
    },
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "",
          "type": "address"
        }
      ],
      "name": "bets",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "bettingOpen",
      "outputs": [
        {
          "internalType": "bool",
          "name": "",
          "type": "bool"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "openBetting",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "owner",
      "outputs": [
        {
          "internalType": "address",
          "name": "",
          "type": "address"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "placeBet",
      "outputs": [],
      "stateMutability": "payable",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "platformFeePercentage",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "playerCount",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "name": "players",
      "outputs": [
        {
          "internalType": "address",
          "name": "",
          "type": "address"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "_winner",
          "type": "address"
        }
      ],
      "name": "setWinner",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "winner",
      "outputs": [
        {
          "internalType": "address",
          "name": "",
          "type": "address"
        }
      ],
      "stateMutability": "view",
      "type": "function"
  }
];

// Web3 provider for owner-signed actions (server-side recommended)
const provider = new Web3.providers.HttpProvider(SEPOLIA_RPC_URL);
const ownerWeb3 = new Web3(provider);
const ownerContract = new ownerWeb3.eth.Contract(unoGameABI, unoGameAddress);
const derivedOwnerAddress = ownerPrivateKey ? ownerWeb3.eth.accounts.privateKeyToAccount(ownerPrivateKey).address : null;
if (derivedOwnerAddress) console.log("Derived Owner Address:", derivedOwnerAddress);


// try to decode standard revert reason from hex data
function decodeRevertReasonFromHex(dataHex) {
  try {
    if (!dataHex) return null;
    if (dataHex.startsWith('0x')) dataHex = dataHex.slice(2);
    // Solidity Error(string) selector: 0x08c379a0
    if (!dataHex.startsWith('08c379a0')) {
      return 'Unknown revert data (not standard Error(string)): 0x' + dataHex;
    }
    // skip selector (4 bytes = 8 hex chars) and the next 32 bytes (offset)
    // structure: selector(4) + offset(32) + strLen(32) + strBytes(...)
    const strLenHex = dataHex.slice(8 + 64, 8 + 64 + 64);
    const strLen = parseInt(strLenHex, 16);
    const strDataHex = dataHex.slice(8 + 64 + 64, 8 + 64 + 64 + strLen * 2);
    // convert hex to utf8
    let str = '';
    for (let i = 0; i < strDataHex.length; i += 2) {
      const code = parseInt(strDataHex.substr(i, 2), 16);
      if (code) str += String.fromCharCode(code);
    }
    try { return decodeURIComponent(escape(str)); } catch (e) { return str; }
  } catch (e) {
    return 'Failed to decode revert reason: ' + e.message;
  }
}

// simulate the tx using eth.call and capture revert data if present
async function simulateTransactionAndGetRevert(to, data, from, value) {
  try {
    await web3.eth.call({ to, data, from, value: value.toString() });
    // If call succeeds, no revert reason
    return null;
  } catch (err) {
    // web3 errors sometimes include .data or .error.data; handle common shapes
    const errData = (err && (err.data || err.result || err.error && err.error.data));
    if (!errData) {
      // try err.message containing hex
      const m = (err && err.message) || '';
      const idx = m.indexOf('0x');
      if (idx >= 0) {
        const hex = m.slice(idx);
        return decodeRevertReasonFromHex(hex);
      }
      return 'No revert data in error object: ' + JSON.stringify(err).slice(0, 200);
    }
    // errData may be object mapping txHash-> { error: message, data: '0x..' } or direct hex
    if (typeof errData === 'string') return decodeRevertReasonFromHex(errData);
    // pick first value that looks like hex
    const vals = Object.values(errData);
    for (const v of vals) {
      if (!v) continue;
      if (typeof v === 'string' && v.startsWith('0x')) return decodeRevertReasonFromHex(v);
      if (v.data && typeof v.data === 'string' && v.data.startsWith('0x')) return decodeRevertReasonFromHex(v.data);
    }
    return 'Could not extract revert data from call error: ' + JSON.stringify(err).slice(0, 200);
  }
}

// safe estimate & cap gas to block limit
async function safeEstimateAndCapGas(estimateMethod, txParams, web3Instance = web3) {
  let gasEstimate;
  try {
    gasEstimate = await estimateMethod(txParams);
  } catch (err) {
    console.warn('estimateGas failed, falling back to default. error:', err && err.message ? err.message : err);
    gasEstimate = 200000; // fallback
  }

  let block;
  try {
    block = await web3Instance.eth.getBlock('latest');
  } catch (err) {
    console.warn('Could not fetch latest block gas limit, using default. error:', err && err.message ? err.message : err);
    block = { gasLimit: 16777216 };
  }
  const blockGasLimit = web3Instance.utils.toBN(block.gasLimit);
  const estimateBN = web3Instance.utils.toBN(gasEstimate);
  const margin = web3Instance.utils.toBN(1000);
  const maxAllowed = blockGasLimit.sub(margin);
  let capped = estimateBN;
  if (estimateBN.gt(maxAllowed)) capped = maxAllowed;
  const minGas = web3Instance.utils.toBN(21000);
  if (capped.lt(minGas)) capped = minGas;
  return capped.toString();
}

// sign+send owner tx (ownerPrivateKey must be set)
async function signAndSendTransactionWithOwner(data, gasLimit) {
  if (!ownerPrivateKey) throw new Error('No owner private key available.');
  const gasPrice = await ownerWeb3.eth.getGasPrice();
  const tx = { to: unoGameAddress, data, gas: gasLimit, gasPrice };
  const signedTx = await ownerWeb3.eth.accounts.signTransaction(tx, ownerPrivateKey);
  return ownerWeb3.eth.sendSignedTransaction(signedTx.rawTransaction);
}

async function init() {
  ctx.font = "12px Arial";
  canvas.style.backgroundColor = '#10ac84';
  cards.src = 'images/deck.svg';
  back.src = 'images/uno.svg';

  document.addEventListener('touchstart', onMouseClick, false);
  document.addEventListener('click', onMouseClick, false);

  playerName = promptPlayerName();
  const playerCookie = getCookie('playerInfo');

  playerName = getCookie('playerName') || promptPlayerName();
  setCookie('playerName', playerName, 24 * 3600);

  await connectToMetaMask();
}

function promptPlayerName() {
  let defaultName = 'Player' + Math.floor(1000 + Math.random() * 9000);
  return prompt('Enter your name:', defaultName) || defaultName;
}

async function connectToMetaMask() {
  if (typeof window.ethereum !== 'undefined') {
    await window.ethereum.request({ method: 'eth_requestAccounts' });
    web3 = new Web3(window.ethereum);

    const accounts = await web3.eth.getAccounts();
    const playerAddress = accounts[0];
    const balanceWei = await web3.eth.getBalance(playerAddress);
    const balanceEther = web3.utils.fromWei(balanceWei, 'ether');
    console.log(`Player's balance: ${balanceEther} ETH`);

    playerName = getCookie('playerName') || promptPlayerName();
    let Info = { Address: playerAddress, Name: playerName };
    setCookie('playerInfo', JSON.stringify(Info), 24 * 3600);

    contractInstance = new web3.eth.Contract(unoGameABI, unoGameAddress);

    try {
      await initializeGame(balanceEther, playerAddress, balanceWei);
    } catch (error) {
      console.error("Error initializing the game:", error);
    }
  } else {
    alert('MetaMask is not installed. Please install MetaMask to play.');
  }
}

async function initializeGame(balanceEther, playerAddress, balanceWei) {
  const platformFeePercentage = await contractInstance.methods.platformFeePercentage().call();
  console.log("Platform Fee Percentage:", platformFeePercentage);

  try {
    const ownerFromContract = await ownerContract.methods.owner().call();
    console.log('Contract owner (from provider):', ownerFromContract);
  } catch (err) {
    console.warn('Could not fetch owner from provider ownerContract:', err);
  }

  const bettingOpen = await contractInstance.methods.bettingOpen().call();

  if (bettingOpen) {
    let betAmountInput = prompt(`Your balance: ${balanceEther} ETH\nEnter your bet amount in Ether:`);
    if (!betAmountInput) {
      alert('No bet amount entered.');
      return;
    }

    const betAmount = web3.utils.toWei(betAmountInput, 'ether'); // string
    const bnBet = web3.utils.toBN(betAmount);
    const bnBalance = web3.utils.toBN(balanceWei);

    if (bnBet.gt(bnBalance)) {
      alert('Insufficient balance for the bet amount.');
      return;
    }

    let playerInfo = getCookie('playerInfo');
    playerInfo = JSON.parse(playerInfo || '{}');
    const prevBet = await contractInstance.methods.bets(playerInfo.Address).call();
    console.log('existing bet for this address:', prevBet);

    // if already bet, connect socket and stop (prevent double bet)
    if (web3.utils.toBN(prevBet).gt(web3.utils.toBN(0))) {
      socket.connect();
      console.log('Already placed a bet previously; connected to socket and returning.');
      return;
    }

    // --- SIMULATE the transaction first to extract revert reason if any ---
    const method = contractInstance.methods.placeBet();
    const encodedABI = method.encodeABI();

    // simulate using eth.call to get revert reason (if any)
    const simulateReason = await simulateTransactionAndGetRevert(unoGameAddress, encodedABI, playerAddress, betAmount);
    if (simulateReason) {
      // There is a revert reason — show and abort
      console.error('Simulation revert reason:', simulateReason);
      alert('Cannot place bet: ' + simulateReason);
      return;
    } else {
      console.log('Simulation succeeded: no revert reason detected.');
    }

    // estimate gas and cap
    const gasToUse = await safeEstimateAndCapGas(
      (params) => method.estimateGas(params),
      { from: playerAddress, value: betAmount },
      web3
    );

    console.log('placeBet gasToUse:', gasToUse);

    try {
      const result = await method.send({ from: playerAddress, value: betAmount, gas: gasToUse });
      console.log('Bet placed:', result);
      socket.connect();
      console.log('Socket connected');
    } catch (error) {
      // If it still reverts, show detailed message and attempt to decode revert using tx hash if available
      console.error('Error placing bet (send):', error);
      const msg = (error && error.message) || JSON.stringify(error);
      alert('Failed to place bet: ' + msg.slice(0, 300));
    }
  } else {
    alert('Betting is closed at the moment. Please try again later.');
  }
}

// --- UI/Socket Play code (unchanged, only minor JSON cookies fixes) ---
function setCookie(name, value, seconds) {
  let date = new Date();
  date.setTime(date.getTime() + (seconds * 1000));
  let expires = "expires=" + date.toUTCString();
  document.cookie = name + "=" + value + ";" + expires + ";path=/";
}

function setPlayerInfo(playerName, playerAddress) {
  let playerInfo = { playerName: playerName, playerAddress: playerAddress };
  let existingPlayers = getCookie('players');

  if (existingPlayers) {
    existingPlayers = JSON.parse(existingPlayers);
  } else {
    existingPlayers = [];
  }

  existingPlayers.push(playerInfo);
  setCookie('players', JSON.stringify(existingPlayers), 24 * 3600);
}

function getCookie(name) {
  name += "=";
  let cookies = document.cookie.split(';');
  for (let i = 0; i < cookies.length; i++) {
    let cookie = cookies[i];
    while (cookie.charAt(0) === ' ') cookie = cookie.substring(1);
    if (cookie.indexOf(name) === 0) return cookie.substring(name.length, cookie.length);
  }
  return null;
}

function printAllPlayers() {
  let players = getCookie('players');
  if (players) {
    players = JSON.parse(players);
    players.forEach(player => {
      console.log(`Player Name: ${player.playerName}, Player Address: ${player.playerAddress}`);
    });
  } else {
    console.log('No players found in cookies.');
  }
}

socket.on('connect', requestRoom);
socket.on('confirmLeave', requestRoom);

function requestRoom() {
  dialog('Waiting for a Room...');
  socket.emit('requestRoom', playerName);
  room = 0;
  hand = [];
  turn = false;
  console.log('>> Room Request', playerName);
}

socket.on('responseRoom', function ([name, people, maxPeople]) {
  if (name !== 'error') {
    room = name;
    console.log('<< Room Response', name);
    dialog(name + ': Waiting for Players (' + people + '/' + maxPeople + ')');
  } else {
    socket.disconnect();
    alert('Game is Ongoing, Please Try Later');
  }
});

socket.on('countDown', function (countDown) {
  if (countDown > 0) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'orange';
    ctx.fillRect(canvas.width / 2 - 10, canvas.height / 2 + 40, 21, 20);
    ctx.fillStyle = 'black';
    ctx.fillText(countDown, canvas.width / 2, canvas.height / 2 + 50);
  } else {
    const width = 800;
    const height = 250;
    ctx.clearRect(canvas.width / 2 - width / 2, canvas.height / 2 - height / 2, width, height);
    ctx.drawImage(back, canvas.width - cdWidth / 2 - 60, canvas.height / 2 - cdHeight / 4, cdWidth / 2, cdHeight / 2);
    ctx.font = 'normal 15px sans-serif';
    ctx.fillText(playerName, 100, 390);
  }
});

socket.on('playerDisconnect', function () {
  console.log('<< Player disconnected', room);
});

function onMouseClick(e) {
  const offsetY = parseInt(window.getComputedStyle(canvas).marginTop);
  const offsetX = parseInt(window.getComputedStyle(canvas).marginLeft);
  const X = e.pageX - offsetX;
  const Y = e.pageY - offsetY;

  let lastCard = (hand.length / 112) * (cdWidth / 3) + (canvas.width / (2 + (hand.length - 1))) * (hand.length) - (cdWidth / 4) + cdWidth / 2;
  let initCard = 2 + (hand.length / 112) * (cdWidth / 3) + (canvas.width / (2 + (hand.length - 1))) - (cdWidth / 4);

  if (Y >= 400 && Y <= 580 && X >= initCard && X <= lastCard) {
    for (let i = 0, pos = initCard; i < hand.length; i++, pos += canvas.width / (2 + (hand.length - 1))) {
      if (X >= pos && X <= pos + canvas.width / (2 + (hand.length - 1))) {
        socket.emit('playCard', [hand[i], room]);
        return;
      }
    }
  } else if (X >= canvas.width - cdWidth / 2 - 60 && X <= canvas.width - 60 &&
    Y >= canvas.height / 2 - cdHeight / 4 && Y <= canvas.height / 2 + cdHeight / 4) {
    socket.emit('drawCard', [1, room]);
  }
}

socket.on('turnPlayer', function (data) {
  if (data === socket.id) {
    turn = true;
    console.log('<< Your turn');
    arrow();
  } else {
    turn = false;
    console.log('<< Not your turn');
  }
});

socket.on('haveCard', function (nums) {
  hand = nums;
  ctx.clearRect(0, 400, canvas.width, canvas.height);

  for (let i = 0; i < hand.length; i++) {
    ctx.drawImage(
      cards,
      1 + cdWidth * (hand[i] % 14),
      1 + cdHeight * Math.floor(hand[i] / 14),
      cdWidth,
      cdHeight,
      (hand.length / 112) * (cdWidth / 3) + (canvas.width / (2 + (hand.length - 1))) * (i + 1) - (cdWidth / 4),
      400,
      cdWidth / 2,
      cdHeight / 2
    );
    console.log('<< Have card', hand[i]);
  }

  if (hand.length === 0) {
    declareWinner();
  }
});

async function declareWinner() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'green';
  ctx.font = 'bold 30px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(playerName + ' wins!', canvas.width / 2, canvas.height / 2);

  let playerInfo = getCookie('playerInfo');
  playerInfo = JSON.parse(playerInfo || '{}');

  if (playerName === playerInfo.Name) {
    console.log("I am owner-like player; attempting to call owner function (if enabled).");
    try {
      await callOnlyOwnerFunction(playerInfo.Address);
      console.log("callOnlyOwnerFunction attempted.");
    } catch (err) {
      console.warn('Owner call skipped or failed:', err && err.message ? err.message : err);
    }
  } else {
    console.log("Normal winner (not owner).");
  }

  socket.emit('gameOver', { winner: playerName, room: room });
}

socket.on('gameOver', function (data) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'green';
  ctx.font = 'bold 30px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(data.winner + ' wins the game!', canvas.width / 2, canvas.height / 2);
});

socket.on('sendCard', function (num) {
  ctx.drawImage(cards, 1 + cdWidth * (num % 14), 1 + cdHeight * Math.floor(num / 14), cdWidth, cdHeight, canvas.width / 2 - cdWidth / 4, canvas.height / 2 - cdHeight / 4, cdWidth / 2, cdHeight / 2);
});

function debugArea(x1, x2, y1, y2) {
  ctx.beginPath();
  ctx.moveTo(0, y1);
  ctx.lineTo(canvas.width, y1);
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, y2);
  ctx.lineTo(canvas.width, y2);
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x1, 0);
  ctx.lineTo(x1, canvas.height);
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, 0);
  ctx.lineTo(x2, canvas.height);
  ctx.closePath();
  ctx.stroke();
}

function chooseColor() {
  let cx = canvas.width / 2;
  let cy = canvas.height / 2;
  let r = cdHeight / 4;
  let colors = ['red', 'blue', 'green', 'gold'];

  for (let i = 0; i < 4; i++) {
    let startAngle = i * Math.PI / 2;
    let endAngle = startAngle + Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, startAngle, endAngle);
    ctx.closePath();
    ctx.fillStyle = colors[i];
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = 'black';
  ctx.textAlign = 'center';
  ctx.fillText("Choose a color", canvas.width / 2, canvas.height / 2 - r - 10);
  ctx.textAlign = 'start';
}

function dialog(text) {
  const width = 800;
  const height = 250;
  ctx.fillStyle = 'orange';
  ctx.fillRect(canvas.width / 2 - width / 2, canvas.height / 2 - height / 2, width, height);
  ctx.fillStyle = 'black';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'normal 15px sans-serif';
  ctx.fillText(playerName, canvas.width / 2, canvas.height / 2 - 50);
  ctx.font = 'normal bold 20px sans-serif';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
}

function arrow() {
  const x = 100;
  const y = 350;
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(x - 5, y - 10, 10, 20);
  ctx.beginPath();
  ctx.moveTo(x - 15, y + 10);
  ctx.lineTo(x + 15, y + 10);
  ctx.lineTo(x, y + 30);
  ctx.fill();
}

// Owner-only setter: setWinner
async function callOnlyOwnerFunction(winnerAddress) {
  if (!ownerPrivateKey) {
    console.warn('Owner private key not set in client; skipping owner transaction. For production, sign owner tx on server.');
    return;
  }

  console.log("Preparing owner setWinner transaction...");
  const data = ownerContract.methods.setWinner(winnerAddress).encodeABI();

  const gasToUse = await safeEstimateAndCapGas(
    (params) => ownerContract.methods.setWinner(winnerAddress).estimateGas(params),
    { from: derivedOwnerAddress },
    ownerWeb3
  );

  try {
    const receipt = await signAndSendTransactionWithOwner(data, gasToUse);
    console.log('Transaction successful:', receipt);
  } catch (error) {
    console.error('Error sending owner transaction:', error);
    throw error;
  }
}

// start
init();
