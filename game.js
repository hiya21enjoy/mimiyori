// ===== 自分たちで調整していい数字 =====
// 話し合いで目指す声の大きさ（ぴったり・チキンレースのお題でねらう数字にもなる）
let TARGET_LEVEL = 20;
// 音の感度（大きいほど、小さい声でも大きな数字になる）
const SENSITIVITY = 15;
// 1人の声を何秒はかるか
const MEASURE_SECONDS = 3;
// さいしょに、まわりの音を何秒はかるか
const CALIBRATE_SECONDS = 3;
// まわりの音より、どれだけ大きければ「声が聞こえた」とみなすか
const MARGIN = 8;

// ===== お題のリスト（自由にふやしたり、かえたり、消したりしてOK！） =====
// type：お題の種類
//   just＝目標の数字に近い人が勝ち
//   chicken＝目標の数字をこえずに、いちばん近い人が勝ち（こえたらアウト）
//   loud＝いちばん大きい声の人が勝ち
// character：お題に出すキャラクター　title：お題　line：何を言えばいいか（大きく出る）
// note：言い方の補足（なくてもOK。小さめの字で出る）
const ROUNDS = [
  { type: "just",    character: "緑.png", title: "音量" + TARGET_LEVEL + "ぴったりをねらえ！",
    line: "好きな季節を言ってね" },
  { type: "chicken", character: "赤.png", title: "チキンレース！ " + TARGET_LEVEL + "をこえずにギリギリをねらえ",
    line: "今日の朝ごはんを言ってね",
    note: "（" + TARGET_LEVEL + "をこえたらアウト！）" },
  { type: "loud",    character: "きくお.png", title: "いちばん大きな声を出せ！",
    line: "「ヤッホー！」と言ってね",
    note: "いちばん大きな声の人が1位！" }
];

// ===== プログラムが使うメモ =====
let players = [];         // 遊ぶ人のリスト（名前と点数）
let roundIndex = 0;       // いま何問目か（0から数える）
let playerIndex = 0;      // いま何人目の番か（0から数える）
let roundResults = [];    // このお題の、みんなの結果をためる箱
let recentLevels = [];    // さいきんの音量をいくつかためる箱（平均用）
let measuring = false;    // いま、だれかの声をはかっている最中か
let measureLevels = [];   // はかっている間の音量をためる箱
let measureStartTime = 0; // はかりはじめた時刻
let calibrating = false;  // いま、まわりの音をはかっている最中か
let calibrateLevels = []; // まわりの音をためる箱
let backgroundLevel = 0;  // まわりの音の大きさ
let checking = false;     // いま、声がはかれるかたしかめている最中か（声のテスト）
let heardInCheck = false; // 声のテストの間に、声が聞こえたか

// ===== 目標の線と説明を、目標の数字にあわせて置く =====
function updateTargetUI() {
  const targetLines = document.querySelectorAll(".targetLine");
  for (let i = 0; i < targetLines.length; i++) {
    targetLines[i].style.left = TARGET_LEVEL + "%";
  }
  const targetLabels = document.querySelectorAll(".targetLabel");
  for (let i = 0; i < targetLabels.length; i++) {
    targetLabels[i].textContent =
      "黒い線 ＝ 話し合いの目標の声の大きさ（" + TARGET_LEVEL + "）";
  }
  document.getElementById("targetValue").textContent = TARGET_LEVEL;
  document.getElementById("targetLevel").value = TARGET_LEVEL;
  document.getElementById("finalTargetText").textContent =
    "🗣️ 話し合いでは、音量「" + TARGET_LEVEL + "」くらいの声を目標にしよう！";
}

updateTargetUI();

// ===== ボタンがおされたら、それぞれの仕事をする =====
const countSelect = document.getElementById("playerCount");
countSelect.addEventListener("change", makeNameInputs); // 人数をかえたら、名前の入力らんを作り直す
document.getElementById("gameStartBtn").addEventListener("click", startGame);
document.getElementById("checkOkBtn").addEventListener("click", startFirstRound);
document.getElementById("recalibrateBtn").addEventListener("click", startCalibrate);
document.getElementById("measureBtn").addEventListener("click", startMeasure);
document.getElementById("nextRoundBtn").addEventListener("click", nextRound);
document.getElementById("againBtn").addEventListener("click", function () {
  location.reload(); // ページを読みこみ直して、さいしょからにする
});
document.getElementById("targetLevel").addEventListener("input", function () {
  TARGET_LEVEL = Number(this.value);
  updateTargetUI();
});

// ページを開いたときに、名前の入力らんを作っておく
makeNameInputs();

// ===== 人数にあわせて、名前の入力らんを作る仕事 =====
function makeNameInputs() {
  const count = Number(countSelect.value); // えらばれた人数（文字なので数字に直す）
  const area = document.getElementById("nameInputs");
  area.innerHTML = ""; // 前の入力らんを全部消す

  for (let i = 1; i <= count; i++) {
    const input = document.createElement("input"); // 入力らんを1つ作る
    input.type = "text";
    input.className = "nameInput";                 // CSSで見た目をつけるための名札
    input.placeholder = i + "人目の名前";
    area.appendChild(input);                       // 画面につけたす
  }
}

// ===== 見せる画面を切りかえる仕事 =====
// id には見せたい画面の名前（"playScreen" など）が入る
function showScreen(id) {
  const screens = document.querySelectorAll(".screen"); // 画面を全部さがす
  for (let i = 0; i < screens.length; i++) {
    screens[i].classList.remove("active");              // 全部かくす
  }
  document.getElementById(id).classList.add("active");  // 見せたい画面だけ見せる
}

// ===== ゲームをはじめる仕事 =====
async function startGame() {
  // 2回おされないように、ボタンをおせなくする
  document.getElementById("gameStartBtn").disabled = true;

  // 名前を読みとって、遊ぶ人のリストを作る
  const inputs = document.querySelectorAll(".nameInput");
  players = [];
  for (let i = 0; i < inputs.length; i++) {
    let name = inputs[i].value.trim(); // まわりの空白をとる
    if (name === "") {
      name = (i + 1) + "人目";          // 名前が空なら「○人目」にする
    }
    players.push({ name: name, score: 0 });
  }

  // マイクを用意する。だめだったら、お知らせを出してやめる
  try {
    await startMic();
  } catch (error) {
    document.getElementById("setupMessage").textContent =
      "マイクが使えませんでした。ブラウザでマイクを「許可」してから、もう一度おしてください";
    document.getElementById("gameStartBtn").disabled = false;
    return;
  }

  // まわりの音をはかる（そのあとは、声のテストへ）
  startCalibrate();
}

// ===== まわりの音をはかる仕事 =====
// 「声のテスト」から、はかり直すときにも使う
function startCalibrate() {
  checking = false;       // 声のテストはいったん止める
  calibrating = true;
  calibrateLevels = [];
  showScreen("calibrateScreen");

  // 決めた秒数がたったら、まわりの音の大きさを決めて、声のテストへ
  setTimeout(function () {
    calibrating = false;
    if (calibrateLevels.length > 0) {
      backgroundLevel = pickLevel(calibrateLevels, 0.7);
    }
    startCheck();
  }, CALIBRATE_SECONDS * 1000);
}

// ===== 声がちゃんとはかれるか、たしかめはじめる仕事 =====
function startCheck() {
  checking = true;
  heardInCheck = false;
  document.getElementById("checkOkBtn").disabled = true; // 声が聞こえるまでは、おせない
  document.getElementById("checkText").classList.remove("ok");
  document.getElementById("checkText").textContent = "…声を待っています";
  showScreen("checkScreen");
}

// ===== 声のテストがおわって、1問目をはじめる仕事 =====
function startFirstRound() {
  checking = false;
  roundIndex = 0;
  startRound();
}

// ===== マイクを用意して、0.2秒ごとに音をはかりつづける仕事 =====
async function startMic() {
  // 「マイクを使ってもいい？」ときいて、OKならマイクの音をもらう
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      noiseSuppression: false, // 雑音カットはオフ
      echoCancellation: true,  // スピーカーの音をひろわないようにする
      autoGainControl: false   // 小さい音を勝手に大きくしない
    }
  });

  // 音を調べる道具セット（今までの音量チェックと同じしくみ）
  const audioContext = new AudioContext();
  const source = audioContext.createMediaStreamSource(stream); // マイクの音を入れる口
  const filter = audioContext.createBiquadFilter();            // 人の声の高さだけ通す「ふるい」
  filter.type = "bandpass";
  filter.frequency.value = 1000;
  filter.Q.value = 0.7;
  const analyser = audioContext.createAnalyser();              // 音を調べる虫めがね
  analyser.fftSize = 512;
  source.connect(filter);                                      // 口 → ふるい → 虫めがね
  filter.connect(analyser);

  const data = new Uint8Array(analyser.fftSize); // 音のデータを入れる箱

  // 0.2秒ごとに音の大きさをはかる
  setInterval(function () {
    analyser.getByteTimeDomainData(data);

    // 音のゆれの大きさを計算する
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const diff = data[i] - 128;
      sum += diff * diff;
    }
    const wave = Math.sqrt(sum / data.length);
    const level = Math.min(100, Math.round(wave * SENSITIVITY)); // 0〜100の数字にする

    // さいきん3回分の平均をとる（一瞬の音にふりまわされないため）
    recentLevels.push(level);
    if (recentLevels.length > 3) {
      recentLevels.shift();
    }
    let total = 0;
    for (let i = 0; i < recentLevels.length; i++) {
      total += recentLevels[i];
    }
    const smoothLevel = Math.round(total / recentLevels.length);

    // バーをのばしたりちぢめたりする（声のテストの画面と、あそぶ画面の両方）
    const bars = document.querySelectorAll(".bar");
    for (let i = 0; i < bars.length; i++) {
      bars[i].style.width = smoothLevel + "%";
    }

    // まわりの音をはかっている最中なら、記録する
    if (calibrating) {
      calibrateLevels.push(smoothLevel);
    }

    // 声のテストの最中なら、声が聞こえているかを調べて見せる
    if (checking) {
      // まわりの音より、はっきり大きければ「声が聞こえた」（あそぶときと同じ決まり）
      if (smoothLevel >= backgroundLevel + MARGIN) {
        heardInCheck = true;
      }
      const checkText = document.getElementById("checkText");
      if (heardInCheck) {
        checkText.textContent = "✅ 声がはかれたよ！（音量 " + smoothLevel + "）";
        checkText.classList.add("ok");
        document.getElementById("checkOkBtn").disabled = false; // ゲームをはじめられる
      } else {
        checkText.textContent = "…まだ聞こえないよ（音量 " + smoothLevel + "）";
      }
    }

    // だれかの声をはかっている最中なら、記録して、のこり時間を見せる
    if (measuring) {
      measureLevels.push(smoothLevel);
      const passed = (Date.now() - measureStartTime) / 1000;         // たった秒数
      const left = Math.max(1, Math.ceil(MEASURE_SECONDS - passed)); // のこり秒数
      document.getElementById("measureText").textContent = "話して！ あと" + left + "秒";
    }
  }, 200);
}

// ===== たくさんの音量の中から「○%の位置」の数字をとり出す仕事 =====
function pickLevel(levels, ratio) {
  const sorted = levels.slice().sort(function (a, b) {
    return a - b; // 小さい順にならべる
  });
  const index = Math.min(Math.floor(sorted.length * ratio), sorted.length - 1);
  return sorted[index];
}

// ===== 1つのお題をはじめる仕事 =====
function startRound() {
  roundResults = []; // 前のお題の結果を消す
  playerIndex = 0;   // 1人目から

  // お題を画面に出す
  const round = ROUNDS[roundIndex];
  document.getElementById("roundNumber").textContent = "お題 " + (roundIndex + 1) + " / " + ROUNDS.length;
  document.getElementById("roundEmoji").innerHTML =
    '<img src="characters/' + encodeURIComponent(round.character) +
    '" alt="">';
  if (round.type === "just") {
    document.getElementById("roundTitle").textContent =
      "音量" + TARGET_LEVEL + "ぴったりをねらえ！";
    document.getElementById("roundNote").textContent = "";
  } else if (round.type === "chicken") {
    document.getElementById("roundTitle").textContent =
      "チキンレース！ " + TARGET_LEVEL + "をこえずにギリギリをねらえ";
    document.getElementById("roundNote").textContent =
      "（" + TARGET_LEVEL + "をこえたらアウト！）";
  } else {
    document.getElementById("roundTitle").textContent = round.title;
    document.getElementById("roundNote").textContent = round.note || "";
  }
  document.getElementById("roundLine").textContent = round.line;

  showScreen("playScreen");
  showTurn();
  document.getElementById("measureText").textContent = "準備ができたら「はかる！」をおしてね";
}

// ===== 「○○さんの番！」を出す仕事 =====
function showTurn() {
  document.getElementById("turnText").textContent = players[playerIndex].name + "さんの番！";
  document.getElementById("measureBtn").disabled = false; // ボタンをおせるようにする
}

// ===== 1人分の声をはかりはじめる仕事 =====
function startMeasure() {
  if (measuring) return; // はかっている最中なら何もしない

  measuring = true;
  measureLevels = [];
  measureStartTime = Date.now();
  document.getElementById("measureBtn").disabled = true; // はかっている間はおせなくする

  // 決めた秒数がたったら、はかりおわり
  setTimeout(finishMeasure, MEASURE_SECONDS * 1000);
}

// ===== 1人分の声をはかりおわったときの仕事 =====
function finishMeasure() {
  measuring = false;

  // 話している間の「大きめのとき」の音量を、その人の声の大きさにする
  let volume = 0;
  if (measureLevels.length > 0) {
    volume = pickLevel(measureLevels, 0.8);
  }

  // まわりの音より、はっきり大きければ「声が聞こえた」
  const heard = volume >= backgroundLevel + MARGIN;

  // 結果を箱に入れる
  const player = players[playerIndex];
  roundResults.push({ player: player, volume: volume, heard: heard });

  // 次の人へ。全員おわったら、このお題の結果を出す
  playerIndex++;
  if (playerIndex < players.length) {
    showTurn();
    document.getElementById("measureText").textContent =
      player.name + "さんの音量は " + volume + "！ 次の人は準備ができたら「はかる！」";
  } else {
    showRoundResult();
  }
}

// ===== 目標の数字までの差を調べる仕事（ちかいほど、小さい数字） =====
function distance(result) {
  return Math.abs(result.volume - TARGET_LEVEL);
}

// ===== その人が「アウト（0点）」かどうかを調べる仕事 =====
// アウトならその理由の文字を返す。アウトでなければ空の文字を返す
function outReason(type, result) {
  // チキンレースでは、声が聞こえなかったらアウト
  if (type === "chicken" && !result.heard) {
    return "声が聞こえなかった…";
  }
  // チキンレースでは、目標をこえたらアウト
  if (type === "chicken" && result.volume > TARGET_LEVEL) {
    return "アウト！ こえちゃった（音量 " + result.volume + "）";
  }
  return "";
}

// ===== このお題の順位と点数を出す仕事 =====
function showRoundResult() {
  const round = ROUNDS[roundIndex];
  const sorted = roundResults.slice(); // 結果をコピーしてから、ならべかえる

  sorted.sort(function (a, b) {
    // アウトの人は、いちばん下にする
    const aOut = outReason(round.type, a) !== "";
    const bOut = outReason(round.type, b) !== "";
    if (aOut !== bOut) {
      return aOut ? 1 : -1;
    }

    if (round.type === "just") {
      // 目標に近い順
      return distance(a) - distance(b);
    } else if (round.type === "chicken") {
      // アウトの人どうしでは、声が聞こえなかった人をいちばん下にする
      if (a.heard !== b.heard) {
        return a.heard ? -1 : 1;
      }
      // あとは、目標に近い順（声の大きさ順ではない！）
      // ・セーフの人：目標をこえていないので、近い順＝目標にギリギリな順
      // ・アウトの人：こえた分が少ない順
      return distance(a) - distance(b);
    } else {
      // 大きい順
      return b.volume - a.volume;
    }
  });

  // 順位にあわせて点数をあげて、リストに書き出す
  // （1位は人数と同じ点、2位はそれより1点少ない…。アウトは0点）
  const list = document.getElementById("roundResultList");
  list.innerHTML = "";
  for (let i = 0; i < sorted.length; i++) {
    const result = sorted[i];
    const reason = outReason(round.type, result);
    let point = players.length - i;
    let note = "音量 " + result.volume;

    if (reason !== "") {
      point = 0;
      note = reason;
    } else if (round.type === "just" || round.type === "chicken") {
      // ねらうお題では、目標までの差も見せる
      note = "音量 " + result.volume + "（" + TARGET_LEVEL + "まであと " + distance(result) + "）";
    }

    result.player.score += point; // 点数をたす

    const li = document.createElement("li");
    li.textContent = (i + 1) + "位：" + result.player.name + "　" + note + "　＋" + point + "点";
    list.appendChild(li);
  }

  // さいごのお題なら、ボタンの文字をかえる
  const button = document.getElementById("nextRoundBtn");
  if (roundIndex === ROUNDS.length - 1) {
    button.textContent = "最終結果を見る";
  } else {
    button.textContent = "次のお題へ";
  }

  showScreen("roundResultScreen");
}

// ===== 次のお題へすすむ仕事 =====
function nextRound() {
  roundIndex++;
  if (roundIndex < ROUNDS.length) {
    startRound();
  } else {
    showFinal();
  }
}

// ===== さいごの順位を出す仕事 =====
function showFinal() {
  // 点数が高い順にならべる
  const sorted = players.slice().sort(function (a, b) {
    return b.score - a.score;
  });

  const medals = ["🥇", "🥈", "🥉"]; // 1〜3位のメダル
  const list = document.getElementById("finalList");
  list.innerHTML = "";
  for (let i = 0; i < sorted.length; i++) {
    const li = document.createElement("li");
    const rank = i < 3 ? medals[i] : (i + 1) + "位"; // 4位からは数字
    li.textContent = rank + "　" + sorted[i].name + "　" + sorted[i].score + "点";
    list.appendChild(li);
  }

  showScreen("finalScreen");
}
