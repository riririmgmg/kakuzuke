const $ = id => document.getElementById(id), ranks = ['神の舌', '上流階級', '普通', '三流', '下民', '犬以下'], colors = ['#e9c34f', '#c7cbd0', '#159bb8', '#eee', '#e88a38', '#222']; let p = [{ name: '父', rank: 0 }, { name: '母', rank: 0 }, { name: '私', rank: 0 }, { name: '弟', rank: 0 }], round = 1, done = false, finished = false, revealing = false, sound = true, history = [], answers = [];
let hostOnly = null;
const latestQuestion = () => history[history.length - 1];
const pendingHosts = () => latestQuestion()?.hosts ?? []; function clear(e) { while (e.firstChild) e.removeChild(e.firstChild) } function replace(e, ...nodes) { clear(e); nodes.forEach(n => e.appendChild(n)) } function el(tag, txt, cls) { let e = document.createElement(tag); if (txt !== undefined) e.textContent = txt; if (cls) e.className = cls; return e } function board(slidingToLastRank = new Set()) { let b = $('board'); clear(b); ranks.forEach((r, i) => { let e = el('div', r, 'cell head'); e.style.background = colors[i]; if (i === 2 || i === 5) e.style.color = 'white'; b.append(e) }); p.forEach(x => { ranks.forEach((r, i) => { let c = el('div', undefined, 'cell'); if (x.rank === i) {
        const tag = el('div', undefined, 'tag');
        if (i === 5 && !slidingToLastRank.has(x)) {
            const image = el('img', undefined, 'eliminated-image');
            image.src = './assets/images/useless.png';
            image.alt = '犬以下';
            tag.append(image);
        } else {
            tag.append(el('span', x.name));
        }
        tag.dataset.player = p.indexOf(x);
        c.append(tag);
    } b.append(c) }) }) } function render(slidingToLastRank) {
    const hasBadChoice = Boolean($('bad').value);
    $('correct').querySelector('option:last-child').disabled = !hasBadChoice;
    board(slidingToLastRank); clear($('people')); clear($('answers')); p.forEach((x, i) => { let row = el('div', undefined, 'person'), input = el('input'); input.value = x.name; input.disabled = history.length > 0 || finished; input.oninput = () => { x.name = input.value; board(); $('answername' + i).textContent = x.name }; let del = el('button', '削除'); del.disabled = p.length <= 1 || history.length > 0 || finished; del.onclick = () => { p.splice(i, 1); answers.splice(i, 1); render() }; row.append(input, del); $('people').append(row); let a = el('div', undefined, 'person'), n = el('strong', x.name); n.id = 'answername' + i; a.append(n); let s = el('select');['', 'A', 'B', ...(hasBadChoice ? ['C'] : []), ...(!hostOnly ? ['host'] : [])].forEach(v => { let o = el('option', v === 'host' ? '出題者' : v || '未回答'); o.value = v; s.append(o) }); s.value = answers[i] || '';
        s.disabled = revealing || done || finished;
        s.onchange = () => answers[i] = s.value;
        a.append(hostOnly && !hostOnly.includes(i) ? el('span', '対象外') : s); $('answers').append(a) }); $('add').disabled = history.length > 0 || finished || p.length >= 12; const questionLabel = '第' + round + '問' + (hostOnly ? '（出題者のみ）' : '');
    const needsHostQuestion = pendingHosts().length > 0;
    const canAdvance = done && !revealing && !finished;
    $('round').textContent = questionLabel;
    $('reveal').disabled = revealing || done || finished;
    $('reveal').textContent = hostOnly ? '出題者のみの正解発表！' : '正解発表！';
    $('next').disabled = $('nextStage').disabled = !canAdvance || needsHostQuestion;
    $('nextStage').classList.toggle('hidden', !canAdvance);
    for (const id of ['hostStage', 'hostQuestion']) {
        $(id).classList.toggle('hidden', !canAdvance || !needsHostQuestion);
    }
    $('finish').disabled = revealing || finished || !history.length || needsHostQuestion || Boolean(hostOnly && !done);
    $('undoReveal').disabled = revealing || finished || !history.length;
    $('questionStatus').textContent = needsHostQuestion
        ? '回答数をそろえるため、' + pendingHosts().map(index => p[index].name).join('、') + 'の出題者専用問題を採点してください。'
        : '';
    for (const id of ['food', 'correct', 'bad']) $(id).disabled = revealing || done || finished;
}
    const answerCards = new Map(['A', 'B', 'C'].map(letter => {
    const image = new Image();
    image.src = './assets/images/card-' + letter.toLowerCase() + '.png';
    return [letter, image];
}));


const finalImage = new Image();
finalImage.src = './assets/images/final.png';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

function slideRanks(previousPositions) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const slides = [];
    for (const tag of $('board').querySelectorAll('.tag')) {
        const previous = previousPositions.get(tag.dataset.player);
        if (previous === undefined || reducedMotion || !tag.animate) continue;
        const offset = previous - tag.getBoundingClientRect().left;
        if (Math.abs(offset) < 1) continue;
        const slide = tag.animate([
            { transform: 'translateX(' + offset + 'px)', opacity: 1 },
            { transform: 'translateX(0)', opacity: 1 }
        ], { duration: 3000, easing: 'ease-in-out', fill: 'forwards' });
        slides.push(slide.finished.catch(() => {}));
    }
    return slides;
}

const resultSoundPath = './assets/images/sounds/Quiz-Results01-2.mp3';
const slideSoundPath = './assets/images/sounds/Motion-Slide01-1(Low).mp3';
const revealSound = new Audio(resultSoundPath);
revealSound.preload = 'auto';

function playEffect(path, waitForEnd = false) {
    if (!sound) return;
    if (revealSound.getAttribute('src') !== path) revealSound.src = path;
    revealSound.currentTime = 0;
    if (!waitForEnd) {
        revealSound.play().catch(() => {});
        return;
    }

    return new Promise(resolve => {
        const finishPlayback = () => {
            revealSound.removeEventListener('ended', finishPlayback);
            revealSound.removeEventListener('error', finishPlayback);
            resolve();
        };
        revealSound.addEventListener('ended', finishPlayback);
        revealSound.addEventListener('error', finishPlayback);
        revealSound.play().catch(finishPlayback);
    });
}

function scoreTable(headers, rows) {
    const table = el('table', undefined, 'score-table');
    const heading = table.createTHead().insertRow();
    for (const title of headers) {
        const cell = el('th', title);
        cell.scope = 'col';
        heading.append(cell);
    }
    const body = table.createTBody();
    for (const values of rows) {
        const row = body.insertRow();
        for (const value of values) {
            row.insertCell().append(value);
        }
    }
    return table;
}

function showResults() {
    const standings = p.map((player, index) => {
        const attempts = history.map(question => question.responses[index]).filter(Boolean);
        const correct = attempts.filter(attempt => attempt.correct).length;
        return { player, correct, incorrect: attempts.length - correct };
    }).sort((a, b) => a.player.rank - b.player.rank || b.correct - a.correct);
    let place = 0;
    const rows = standings.map(({ player, correct, incorrect }, index) => {
        const previous = standings[index - 1];
        if (!previous || previous.player.rank !== player.rank || previous.correct !== correct) {
            place = index + 1;
        }
        const name = el('span', player.name, 'score-name');
        if (place === 1) {
            const crown = el('img', undefined, 'score-crown');
            crown.src = './assets/images/crown.png';
            crown.alt = '';
            name.prepend(crown);
        }
        return [
            el('span', place + '位', place === 1 ? 'score-place first' : 'score-place'),
            name,
            String(correct), String(incorrect),
            el('span', ranks[player.rank], 'score-rank rank-' + player.rank)
        ];
    });
    replace($('standings'), scoreTable(['順位', '参加者', '正解', '不正解', '最終ランク'], rows));

    const rounds = new Map();
    for (const question of history) {
        if (!question.hostOnly) {
            rounds.set(question.round, { food: question.food, outcomes: [] });
        }
        const { outcomes } = rounds.get(question.round);
        question.responses.forEach((attempt, index) => {
            if (!attempt) return;
            outcomes[index] = attempt.correct ? ['正解', 'score-correct']
                : attempt.answer === question.bad ? ['絶対アカン', 'score-bad']
                : ['不正解', 'score-incorrect'];
        });
    }
    const questions = Array.from(rounds, ([round, { food, outcomes }]) => [
        '第' + round + '問 ' + food,
        ...p.map((_, index) => {
            const [label, className] = outcomes[index] ?? [];
            return el('span', label, className);
        })
    ]);
    replace($('questionScores'), scoreTable(['問題', ...p.map(player => player.name)], questions));
}

function updateResultPage() {
    const showDetails = finished && location.hash === '#question-results';
    $('stage').closest('main').classList.toggle('hidden', showDetails);
    $('question-results').classList.toggle('hidden', !showDetails);
    if (showDetails) $('detailsTitle').focus();
}

window.addEventListener('hashchange', updateResultPage);

let audio;
function tone() {
    if (!sound) return;
    try {
        if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
        const play = () => {
            const notes = [
                [523, 0, .18],
                [523, .19, .09],
                [659, .29, .09],
                [1047, .4, .58]
            ];
            for (const [frequency, offset, duration] of notes) {
                const oscillator = audio.createOscillator();
                const gain = audio.createGain();
                const start = audio.currentTime + offset;
                oscillator.type = 'triangle';
                oscillator.frequency.value = frequency;
                gain.gain.setValueAtTime(.12, start);
                gain.gain.exponentialRampToValueAtTime(.001, start + duration);
                oscillator.connect(gain).connect(audio.destination);
                oscillator.start(start);
                oscillator.stop(start + duration);
            }
        };
        if (audio.state === 'running') play();
        else audio.resume().then(play).catch(() => {});
    } catch {}
}
    $('add').onclick = () => { p.push({ name: '参加者' + (p.length + 1), rank: 0 }); render() }; $('bad').onchange = () => {
    if (!$('bad').value) {
        if ($('correct').value === 'C') $('correct').value = '';
        answers = answers.map(answer => answer === 'C' ? '' : answer);
    }
    render();
};
$('reveal').onclick = async () => {
    if (revealing || done || finished) return;
    const c = $('correct').value, b = $('bad').value;
    if (!c || c === b) {
        alert('正解と絶対アカンを確認してください');
        return;
    }
    const eligible = hostOnly ?? p.map((_, index) => index);
    if (eligible.some(index => !answers[index])) {
        alert('回答者の回答を入力してください。出題者は「出題者」を選んでください。');
        return;
    }
    const hosts = hostOnly ? [] : eligible.filter(index => answers[index] === 'host');
    if (hosts.length === eligible.length) {
        alert('回答者を1人以上設定してください');
        return;
    }
    const draft = { round, foodInput: $('food').value, correct: c, bad: b,
        answers: [...answers], hostOnly, previousRanks: p.map(player => player.rank) };
    revealing = true;
    $('reveal').disabled = true;
    $('exitStage').disabled = true;
    if (sound) {
        playEffect(resultSoundPath);
        try {
            if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
            audio.resume().catch(() => {});
        } catch {}
    }
    const notice = $('notice');
    const screen = $('revealScreen');
    const revealText = $('revealText');
    const card = $('revealCard');
    const answer = '正解は…「' + c + '」！';
    const root = document.documentElement;
    let enteredFullscreen = false;
    revealText.textContent = '正解は…';
    screen.classList.remove('hidden');
    presentation(true);
    if (!document.fullscreenElement && root.requestFullscreen) {
        root.requestFullscreen().then(() => {
            enteredFullscreen = true;
        }).catch(() => {});
    }
    try {
        await wait(5000);
        revealText.textContent = answer;
        const image = answerCards.get(c);
        card.alt = '正解カード ' + c;
        card.onload = () => card.classList.remove('hidden');
        card.onerror = () => card.classList.add('hidden');
        card.src = image.src;
        if (card.complete && card.naturalWidth) card.classList.remove('hidden');
        await wait(2500);
        screen.classList.add('hidden');
        notice.textContent = answer;
        const previousPositions = new Map(
            Array.from($('board').querySelectorAll('.tag'), tag => [
                tag.dataset.player, tag.getBoundingClientRect().left
            ])
        );
        const food = draft.foodInput || '食材';
        const slidingToLastRank = new Set();
        const responses = p.map((player, index) => {
            if (!eligible.includes(index) || hosts.includes(index)) return null;
            const answer = answers[index];
            const correct = answer === c;
            const previousRank = player.rank;
            const penalty = correct ? 0 : answer === b ? 2 : 1;
            player.rank = Math.min(5, previousRank + penalty);
            if (previousRank < 5 && player.rank === 5) slidingToLastRank.add(player);
            return { answer, correct, drop: player.rank - previousRank };
        });
        history.push({ ...draft, food, hosts, responses });
        renderHistory();
        render(slidingToLastRank);
        const slides = slideRanks(previousPositions);
        if (responses.some(attempt => attempt?.drop)) {
            playEffect(slideSoundPath);
        } else {
            tone();
        }
        await Promise.all(slides);
        done = true;
    } finally {
        revealing = false;
        screen.classList.add('hidden');
        card.classList.add('hidden');
        card.onload = card.onerror = null;
        card.removeAttribute('src');
        if (enteredFullscreen && document.fullscreenElement === root) {
            document.exitFullscreen().catch(() => {});
        }
        $('exitStage').disabled = false;
        render();
    }
}; function renderHistory() {
    if (!history.length) {
        $('history').textContent = 'まだ回答がありません。';
        return;
    }
    replace($('history'), ...history.map(question => {
        const lines = question.responses.map((attempt, index) => {
            if (!attempt) return p[index].name + '：' + (question.hosts.includes(index) ? '出題者' : '対象外');
            const outcome = attempt.correct ? '正解' : '不正解' + (attempt.drop ? ' ↓' + attempt.drop : '');
            return p[index].name + '：' + attempt.answer + ' ' + outcome;
        });
        const label = '第' + question.round + '問' + (question.hostOnly ? '（出題者のみ）' : '');
        return el('p', label + ' ' + question.food + ' ／ 正解 ' + question.correct + ' ／ ' + lines.join('　'));
    }));
}

function startQuestion(onlyHosts) {
    if (!done || revealing || finished) return;
    const hosts = pendingHosts();
    if (Boolean(hosts.length) !== onlyHosts) return;
    if (!onlyHosts) round++;
    hostOnly = onlyHosts ? [...hosts] : null;
    done = false;
    answers = [];
    $('food').value = latestQuestion().foodInput;
    $('correct').value = $('bad').value = '';
    $('notice').textContent = '第' + round + '問' + (hostOnly ? '（出題者のみ）' : '');
    render();
    presentation(false);
}

$('next').onclick = $('nextStage').onclick = () => startQuestion(false);
$('hostQuestion').onclick = $('hostStage').onclick = () => startQuestion(true);
$('undoReveal').onclick = () => {
    if (revealing || finished || !history.length) return;
    if (!done && answers.some(Boolean) && !confirm('入力中の回答を破棄して、直前の発表を取り消しますか？')) return;
    const question = history.pop();
    round = question.round;
    hostOnly = question.hostOnly;
    answers = [...question.answers];
    p.forEach((player, index) => { player.rank = question.previousRanks[index]; });
    $('food').value = question.foodInput;
    $('correct').value = question.correct;
    $('bad').value = question.bad;
    done = false;
    $('notice').textContent = '第' + round + '問' + (hostOnly ? '（出題者のみ）' : '');
    renderHistory();
    render();
    presentation(false);
};
$('finish').onclick = async () => {
    if (revealing || finished || !history.length || pendingHosts().length || (hostOnly && !done)) return;
    const counts = p.map((_, index) => history.filter(question => question.responses[index]).length);
    if (!counts.every(count => count === counts[0])) {
        alert('全員の回答数をそろえてから最終結果を発表してください。');
        return;
    }
    if (!done && answers.some(Boolean) && !confirm('未発表の回答を破棄して終了しますか？')) return;

    revealing = true;
    $('finish').disabled = true;
    $('exitStage').disabled = true;
    const screen = $('revealScreen');
    const card = $('revealCard');
    $('revealText').textContent = '最終結果発表！';
    card.alt = '最終結果発表';
    card.onload = () => card.classList.remove('hidden');
    card.onerror = () => card.classList.add('hidden');
    card.src = finalImage.src;
    if (card.complete && card.naturalWidth) card.classList.remove('hidden');
    screen.classList.remove('hidden');
    presentation(true);
    try {
        await Promise.all([playEffect(resultSoundPath, true), wait(1500)]);
        finished = true;
        $('notice').textContent = '最終結果発表！';
        $('board').classList.add('hidden');
        $('final').classList.remove('hidden');
        showResults();
        window.history.replaceState(null, '', '#final');
        updateResultPage();
    } finally {
        revealing = false;
        screen.classList.add('hidden');
        card.classList.add('hidden');
        card.onload = card.onerror = null;
        card.removeAttribute('src');
        $('exitStage').disabled = false;
        render();
    }
}; $('sound').onclick = () => { sound = !sound; $('sound').textContent = '効果音 ' + (sound ? 'ON' : 'OFF'); if (sound) tone() }; function presentation(on) { document.body.classList.toggle('presentation', on); $('exitStage').classList.toggle('hidden', !on); window.scrollTo(0, 0) } $('full').textContent = 'テレビ表示'; $('full').onclick = () => presentation(true); $('exitStage').onclick = () => presentation(false); $('reset').onclick = () => { if (confirm('全結果をリセットしますか？')) { window.history.replaceState(null, '', location.pathname + location.search); location.reload(); } }; render(); $("startup").style.display = "none";
