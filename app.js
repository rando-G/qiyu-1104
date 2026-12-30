/* ==========================================================================
   栖隅 QIYU · 1104室 — Escalating Psychological Horror State Machine
   ========================================================================== */

(() => {
  const audio = window.horrorAudio;

  // ------------------------------------------------------------------------
  // State
  // ------------------------------------------------------------------------
  const state = {
    dread: 0, // 0 .. 100
    stage: 0, // 0, 1, 2, 3, 4
    elapsedSec: 0,
    currentRoom: 'living',
    roomTime: { living: 0, bedroom: 0, hallway: 0, cctv: 0 },
    visitorName: '',
    chatOpen: false,
    chatStageTriggered: new Set(),
    unreadCount: 0,
    voidClicked: false,
    hotspotInspected: new Set(),
    tabLeftAt: null,
    tabReturnCount: 0,
    peepholeOpened: false,
    climaxTriggered: false,
    epilogue: false,
    mouse: { x: window.innerWidth / 2, y: window.innerHeight / 2, lastMove: Date.now() },
    entityStep: 0, // 0..4 movement across floorplan
    consoleLoggedStage: -1,
    cctvFigureApproach: 0, // 0..1
  };

  // Room definitions (normal vs creepy photography + anomaly hotspots)
  const ROOMS = {
    living: {
      index: '01',
      normal: 'assets/living-normal.jpg',
      creepy: 'assets/living-creepy.jpg',
      badge: ['实景拍摄 · 客厅', '实景拍摄 · 客厅', '客厅 · 镜面反常', '客厅 · 镜中多出1人', '它正在看你'],
      caption: [
        '午后阳光斜射进米色亚麻沙发与原木地板，左侧定制全身镜可延展空间纵深感。',
        '午后光线比拍摄时暗了一点。左侧的落地全身镜正对着米色沙发。',
        '请仔细看左侧的落地镜——沙发后面明明没有人，为什么镜子里站着一个影子？',
        '它一直在镜子里站着，头微微偏向你这边。不要把目光移开太久。',
        '镜子里的客厅，才是你现在身处的地方。',
      ],
      hotspot: {
        x: '22%',
        y: '48%',
        label: '检视落地镜反光',
        toast: '放大检视：镜中沙发后方存在未登记人形轮廓，距离镜头约 2.8 米。',
      },
    },
    bedroom: {
      index: '02',
      normal: 'assets/bedroom-normal.jpg',
      creepy: 'assets/bedroom-creepy.jpg',
      badge: ['实景拍摄 · 主卧', '实景拍摄 · 主卧', '主卧 · 衣柜门未关严', '主卧 · 柜内温度 36.4℃', '别看缝隙里面'],
      caption: [
        '静谧主卧配备 3.6 米隐形按压通顶衣柜，午后极简线条干净克制。',
        '床单有一处轻微压痕，像是刚刚有人坐在这里看过窗外。',
        '左侧原本紧闭的白色衣柜门，现在悄无声息地打开了十余厘米的缝隙。',
        '门缝里有五根苍白的手指扣在门板上，一双没有焦距的眼睛正盯着你的屏幕。',
        '它马上就要从衣柜里走出来了。',
      ],
      hotspot: {
        x: '24%',
        y: '45%',
        label: '检视衣柜门缝',
        toast: '异常读数：柜门缝隙内检测到微弱呼吸气流，内部纵深超过墙体厚度。',
      },
    },
    hallway: {
      index: '03',
      normal: 'assets/hallway-normal.jpg',
      creepy: 'assets/hallway-creepy.jpg',
      badge: ['实景拍摄 · 玄关', '实景拍摄 · 玄关', '玄关 · 纵深异常', '玄关 · 实测长度 47.2m', '它在走廊尽头'],
      caption: [
        '浅色橡木入户长廊配有感应暖光灯带，右侧为隐藏式换鞋凳与储物柜。',
        '玄关走廊在透视上似乎比 5.4㎡ 稍微深了一些，地面有一点未干的水渍。',
        '感应灯变成了病态的昏黄色。湿漉漉的赤脚脚印正从深处一步步延伸向镜头前。',
        '走廊尽头的门框边站着一个极瘦的黑影，歪着头一动不动地望着玄关门。',
        '脚印刚刚又往前多了一步。',
      ],
      hotspot: {
        x: '53%',
        y: '48%',
        label: '放大走廊尽头',
        toast: '距离测算失败：走廊尽头的黑影身高约 2.18 米，颈部倾斜角度异常。',
      },
    },
    cctv: {
      index: '04',
      normal: 'assets/hallway-creepy.jpg',
      creepy: 'assets/hallway-creepy.jpg',
      badge: ['11F 走廊监控', '11F 走廊监控', 'CAM-11F · 实时夜视', 'CAM-11F · 检测到门外移动', 'CAM-11F · 就在门前'],
      caption: [
        '11 层公共走廊门禁监控画面。',
        '11 层公共走廊门禁监控画面。',
        '实时红外画面：1104 室防盗门外走廊灯光闪烁，检测到异常低速移动。',
        '信号每次中断后，走廊里那个身影都会离 1104 室的房门更近一步。',
        '画面丢失——它已经贴在防盗门猫眼外侧。',
      ],
      hotspot: {
        x: '50%',
        y: '46%',
        label: '切换至防盗门猫眼',
        toast: '正在接入 1104 室防盗门猫眼……',
      },
    },
  };

  // Floorplan room descriptions per stage
  const FLOORPLAN_INFO = {
    living: {
      name: '阳光客厅 · 24.5 ㎡',
      desc: [
        '南向大面宽客厅，落地窗连接观景阳台。左侧定制全身镜不可移动，为房东保留软装。',
        '南向客厅。实测左侧全身镜在无风状态下偶有轻微共振，镜面成像存在极细微延迟。',
        '客厅中央的沙发在凌晨 03:00 会出现压痕。镜子里站着的人不属于当前租客登记名单。',
      ],
      meta: ['层高：2.95 m', '采光面宽：4.2 m'],
    },
    balcony: {
      name: '南向阳台 · 4.7 ㎡',
      desc: [
        '全封闭断桥铝观景阳台，俯瞰翠微里中央竹林景观，隔绝外界喧嚣。',
        '断桥铝窗锁已从外部加装限位器，最大开启角度 12 度。',
        '窗外看不见对面 2 号楼的灯光。不要试图在夜晚推开纱帘确认外面是什么。',
      ],
      meta: ['封窗材质：双层中空', '外立面：11 层无防盗网'],
    },
    hallway: {
      name: '入户玄关 · 5.4 ㎡',
      desc: [
        '进门即见独立玄关走廊，配备人体红外感应暖光灯带与嵌入式鞋柜。',
        '红外感应灯在室内无人时频繁触发，物业记录显示每晚约触发 14 次。',
        '入户防盗门内侧反锁旋钮无法完全回弹。门外常有湿润的滴水声。',
      ],
      meta: ['标称长度：3.8 m', '红外异常：夜间高频'],
    },
    bath: {
      name: '独立卫浴 · 5.8 ㎡',
      desc: [
        '干湿分离卫浴空间，配置智能恒温花洒与除雾镜柜。',
        '镜面除雾功能关闭后，玻璃上偶尔会浮现类似手掌按压的雾痕。',
        '紧邻右侧封闭管道井。深夜花洒关闭时，下水管道内常传出极轻的啜泣或呼吸声。',
      ],
      meta: ['水表状态：夜间持续微走', '紧邻：封闭管道井'],
    },
    bedroom: {
      name: '静谧主卧 · 16.8 ㎡',
      desc: [
        '主卧配备整面 3.6m 定制白色通顶衣柜与天然亚麻寝具，隔音表现优异。',
        '通顶衣柜背板紧贴 4.7㎡ 封闭管道井。柜内底层常年潮湿，带有淡淡铁锈味。',
        '衣柜门无法从外部彻底扣紧。背板后方存在一道可供成年人侧身通过的竖向缝隙。',
      ],
      meta: ['衣柜进深：62 cm（异常）', '背板后方：空腔'],
    },
    study: {
      name: '次卧 / 书房 · 11.2 ㎡',
      desc: [
        '灵活次卧空间，可用作居家工作室或独立书房，配备实木长桌。',
        '前任租客陆辰曾在此连续通宵修图，其电脑在最后登录网页看房后未再关机。',
        '房间内所有纸张与日历都停留在 2021 年 11 月 4 日。',
      ],
      meta: ['当前状态：空置', '温湿度：14.2℃ / 81%'],
    },
    void: {
      name: '封闭管道井 · 4.7 ㎡',
      desc: [
        '建筑公共设备管道井，已于竣工时封堵，不计入实际居住使用面积。',
        '【图纸冲突】该区域面积高达 4.7㎡，远超普通高层住宅管道井标准，且 10 楼与 12 楼图纸中均不存在此空间。',
        '【未登记隔层】内部无任何给排水管线。内壁留有大量自内向外抓挠的划痕。它就住在这里。',
      ],
      meta: ['建筑登记：无此空间', '内侧声学读数：有心跳'],
    },
  };

  // Floorplan entity path (moving from void -> bedroom -> living -> hallway/you)
  const ENTITY_WAYPOINTS = [
    { x: 421, y: 184, label: '声源' },
    { x: 455, y: 175, label: '它在衣柜' },
    { x: 495, y: 112, label: '它在主卧' },
    { x: 250, y: 145, label: '它在客厅' },
    { x: 352, y: 112, label: '它在你身后' },
  ];

  // ------------------------------------------------------------------------
  // DOM Cache
  // ------------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);

  const dom = {
    body: document.body,
    ambienceBar: $('ambience-bar'),
    enableAudioBtn: $('enable-audio-btn'),
    dismissAudioBtn: $('dismiss-audio-btn'),
    audioToggle: $('audio-toggle'),
    soundLabel: $('sound-label'),
    liveViewerText: $('live-viewer-text'),
    photoViewport: $('photo-viewport'),
    photoNormal: $('photo-normal'),
    photoCreepy: $('photo-creepy'),
    photoBadge: $('photo-badge'),
    photoTimestamp: $('photo-timestamp'),
    photoCaption: $('photo-caption'),
    photoCounter: $('photo-counter'),
    photoHotspot: $('photo-hotspot'),
    hotspotLabel: $('hotspot-label'),
    tabCctv: $('tab-cctv'),
    cctvCanvas: $('cctv-canvas'),
    atmCanvas: $('atmosphere-canvas'),
    subliminalFlash: $('subliminal-flash'),
    subliminalText: $('subliminal-text'),
    toast: $('toast'),
    // Floorplan
    fpMarkerYou: $('fp-marker-you'),
    fpMarkerEntity: $('fp-marker-entity'),
    fpEntityText: $('fp-entity-text'),
    fpVoidLabel: $('fp-void-label'),
    fpInspEyebrow: $('fp-insp-eyebrow'),
    fpInspName: $('fp-insp-name'),
    fpInspDesc: $('fp-insp-desc'),
    fpInspMeta: $('fp-insp-meta'),
    // Sidebar / Booking
    priceAmount: $('price-amount'),
    priceUnit: $('price-unit'),
    priceTerms: $('price-terms'),
    landlordName: $('landlord-name'),
    landlordStatus: $('landlord-status'),
    bookingForm: $('booking-form'),
    visitDate: $('visit-date'),
    visitSlot: $('visit-slot'),
    visitorName: $('visitor-name'),
    bookSubmitBtn: $('book-submit-btn'),
    peepholeTriggerBtn: $('peephole-trigger-btn'),
    bookingFootnote: $('booking-footnote'),
    dwellTelemetry: $('dwell-telemetry'),
    telTime: $('tel-time'),
    telLock: $('tel-lock'),
    telDist: $('tel-dist'),
    // Chat
    chatToggleBtn: $('chat-toggle-btn'),
    chatBtnLabel: $('chat-btn-label'),
    chatUnread: $('chat-unread'),
    chatDrawer: $('chat-drawer'),
    chatCloseBtn: $('chat-close-btn'),
    chatAgentName: $('chat-agent-name'),
    chatAgentStatus: $('chat-agent-status'),
    chatMessages: $('chat-messages'),
    chatQuickReplies: $('chat-quick-replies'),
    chatInputForm: $('chat-input-form'),
    chatInput: $('chat-input'),
    // Peephole & Climax
    peepholeModal: $('peephole-modal'),
    peepholeClock: $('peephole-clock'),
    peepholeGlass: $('peephole-glass'),
    peepholeHallImg: $('peephole-hall-img'),
    peepholeEntityImg: $('peephole-entity-img'),
    peepholeBlackout: $('peephole-blackout'),
    peepholeCaption: $('peephole-caption'),
    peepholeLeanBtn: $('peephole-lean-btn'),
    peepholeLockBtn: $('peephole-lock-btn'),
    climaxScare: $('climax-scare'),
    scareCaption: $('scare-caption'),
    // Dev & Replay
    replayBtn: $('replay-btn'),
    secretDevToggle: $('secret-dev-toggle'),
    devPanel: $('dev-panel'),
    devClose: $('dev-close'),
    devDreadVal: $('dev-dread-val'),
    devStageVal: $('dev-stage-val'),
  };

  // ------------------------------------------------------------------------
  // Utilities
  // ------------------------------------------------------------------------
  function nowTimeStr(withSec = false) {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return withSec
      ? `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
      : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function formatDuration(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  let toastTimer = null;
  function showToast(msg, duration = 3400) {
    dom.toast.textContent = msg;
    dom.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => dom.toast.classList.remove('show'), duration);
  }

  function triggerSubliminal(text = '不要回头', ms = 85) {
    if (state.epilogue || state.peepholeOpened) return;
    dom.subliminalText.textContent = text;
    dom.subliminalFlash.classList.add('active');
    setTimeout(() => dom.subliminalFlash.classList.remove('active'), ms);
  }

  function triggerScreenTremor() {
    dom.body.classList.remove('screen-tremor');
    void dom.body.offsetWidth;
    dom.body.classList.add('screen-tremor');
  }

  function addDread(amount) {
    if (state.epilogue || state.climaxTriggered) return;
    state.dread = Math.min(100, Math.max(0, state.dread + amount));
    syncWorldToDread();
  }

  // ------------------------------------------------------------------------
  // Audio Unlock & Controls
  // ------------------------------------------------------------------------
  function syncAudioUI(on) {
    dom.audioToggle.classList.toggle('active', on);
    dom.soundLabel.textContent = on ? '环境音' : '静音';
    if (on) {
      dom.ambienceBar.classList.add('hidden');
    }
  }

  dom.enableAudioBtn.addEventListener('click', async () => {
    await audio.enable();
    syncAudioUI(true);
    showToast('已开启 1104 室实景声场');
  });

  dom.dismissAudioBtn.addEventListener('click', () => {
    dom.ambienceBar.classList.add('hidden');
  });

  dom.audioToggle.addEventListener('click', async () => {
    const on = audio.toggle();
    syncAudioUI(on);
  });

  // Also quietly offer/arm audio on first meaningful user click if they clicked a photo or chat
  let firstGestureSeen = false;
  window.addEventListener('pointerdown', (e) => {
    if (firstGestureSeen) return;
    if (e.target.closest('#audio-toggle') || e.target.closest('#dismiss-audio-btn')) {
      firstGestureSeen = true;
      return;
    }
    firstGestureSeen = true;
    // Automatically enable subtle ambient room audio on first interaction for seamless immersion
    audio.enable().then(() => syncAudioUI(true)).catch(() => {});
  }, { passive: true });

  // ------------------------------------------------------------------------
  // Gallery & Dual-Layer Photographic Anomaly
  // ------------------------------------------------------------------------
  function renderRoom(roomKey) {
    state.currentRoom = roomKey;
    const room = ROOMS[roomKey];
    const st = state.epilogue ? 0 : state.stage;

    document.querySelectorAll('.thumb-btn').forEach((btn) => {
      const active = btn.dataset.room === roomKey;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const isCctv = roomKey === 'cctv';
    dom.photoViewport.classList.toggle('cctv-mode', isCctv);

    if (!isCctv) {
      dom.photoNormal.src = room.normal;
      dom.photoCreepy.src = room.creepy;
    }

    dom.photoBadge.textContent = room.badge[st] || room.badge[0];
    dom.photoCaption.textContent = state.epilogue && roomKey === 'living'
      ? '午后阳光重新洒满客厅。左侧落地镜的深处，似乎多了一道很淡的影子。'
      : (room.caption[st] || room.caption[0]);

    const totalTabs = dom.tabCctv.classList.contains('hidden-tab') ? '03' : '04';
    dom.photoCounter.textContent = `${room.index} / ${totalTabs}`;

    // Photo timestamp subtly shifts from archived date to LIVE user clock
    if (state.epilogue) {
      dom.photoTimestamp.textContent = `今日 ${nowTimeStr()} · 已完成入住`;
    } else if (st === 0) {
      dom.photoTimestamp.textContent = '2026-12-28 15:10 · 自然光';
    } else if (st === 1) {
      dom.photoTimestamp.textContent = '2026-12-28 17:46 · 阴天';
    } else if (st === 2) {
      dom.photoTimestamp.textContent = `今日 ${nowTimeStr()} · 室内低照度`;
    } else {
      dom.photoTimestamp.textContent = `实时同步 ${nowTimeStr(true)} · 1104室`;
    }

    // Position & toggle anomaly hotspot
    dom.photoHotspot.style.left = room.hotspot.x;
    dom.photoHotspot.style.top = room.hotspot.y;
    dom.hotspotLabel.textContent = room.hotspot.label;
    dom.photoHotspot.classList.toggle('visible', !state.epilogue && (st >= 2 || isCctv));

    updatePhotoCreepyBlend();
  }

  function updatePhotoCreepyBlend() {
    if (state.epilogue) {
      dom.photoCreepy.style.opacity = '0';
      return;
    }
    // Smoothly blend creepy image over normal image as dread increases
    // Stage 0 (<20): 0
    // Stage 1 (20..40): very subtle 0.08..0.28 (uncanny dusk & faint mirror hint)
    // Stage 2 (40..68): 0.35..0.78 (clearly eerie)
    // Stage 3+ (68..100): 0.88..1.0 (full nightmare)
    let op = 0;
    if (state.dread >= 18) {
      op = Math.min(1, Math.pow((state.dread - 18) / 62, 1.15));
    }
    dom.photoCreepy.style.opacity = op.toFixed(3);
  }

  document.querySelectorAll('.thumb-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.room;
      renderRoom(target);
      addDread(3.2);
      if (state.stage >= 2 && target !== 'cctv') {
        // Brief micro-glitch snap when switching photos in Stage 2+
        dom.photoViewport.classList.add('glitch-snap');
        audio.playPipeTick();
        setTimeout(() => dom.photoViewport.classList.remove('glitch-snap'), 160);
      }
    });
  });

  dom.photoHotspot.addEventListener('click', () => {
    const roomKey = state.currentRoom;
    const room = ROOMS[roomKey];
    if (roomKey === 'cctv') {
      openPeepholeClimax();
      return;
    }
    showToast(room.hotspot.toast, 4400);
    state.hotspotInspected.add(roomKey);
    audio.playWhisperSweep();
    triggerScreenTremor();
    addDread(7.5);

    if (roomKey === 'living') {
      pushAgentMessage('您把落地镜放大了……其实您不用靠屏幕这么近，它已经能看清您的脸了。', true);
    } else if (roomKey === 'bedroom') {
      pushAgentMessage('不要再看主卧衣柜的门缝了。每次有人放大那张照片，柜门就会再开一厘米。', true);
    } else if (roomKey === 'hallway') {
      pushAgentMessage('玄关的脚印是湿的。您刚刚是不是听见门外有脚步声了？', true);
    }
  });

  // ------------------------------------------------------------------------
  // Live Infrared CCTV Canvas (Tab 04)
  // ------------------------------------------------------------------------
  const cctvCtx = dom.cctvCanvas.getContext('2d');
  const cctvBgImg = new Image();
  cctvBgImg.src = 'assets/hallway-creepy.jpg';
  let cctvGlitchUntil = 0;

  function drawCctvFrame() {
    if (state.currentRoom === 'cctv' && !state.epilogue) {
      const w = dom.cctvCanvas.width;
      const h = dom.cctvCanvas.height;
      const now = Date.now();

      // Occasional signal drop where the dark figure steps closer!
      if (Math.random() < 0.008 && now > cctvGlitchUntil + 2600) {
        cctvGlitchUntil = now + 220 + Math.random() * 240;
        state.cctvFigureApproach = Math.min(1, state.cctvFigureApproach + 0.22);
        audio.playDoorLatch();
      }

      const isGlitching = now < cctvGlitchUntil;

      // Base image scaled dynamically as figure gets closer
      const zoom = 1 + state.cctvFigureApproach * 0.42;
      cctvCtx.save();
      cctvCtx.fillStyle = '#050806';
      cctvCtx.fillRect(0, 0, w, h);

      if (cctvBgImg.complete && cctvBgImg.naturalWidth > 0) {
        const sw = w * zoom;
        const sh = h * zoom;
        const dx = (w - sw) / 2 + (isGlitching ? (Math.random() - 0.5) * 28 : 0);
        const dy = (h - sh) / 2 + (isGlitching ? (Math.random() - 0.5) * 14 : 0);
        cctvCtx.filter = 'grayscale(100%) contrast(145%) brightness(62%)';
        cctvCtx.drawImage(cctvBgImg, dx, dy, sw, sh);
        cctvCtx.filter = 'none';
      }

      // Sickly night-vision green tint
      cctvCtx.fillStyle = 'rgba(18, 44, 24, 0.34)';
      cctvCtx.fillRect(0, 0, w, h);

      // Looming shadowy silhouette when close (approach > 0.45)
      if (state.cctvFigureApproach > 0.45) {
        const alpha = Math.min(0.85, (state.cctvFigureApproach - 0.4) * 1.25);
        const scale = 0.55 + state.cctvFigureApproach * 0.9;
        cctvCtx.fillStyle = `rgba(3, 5, 4, ${alpha})`;
        cctvCtx.beginPath();
        // Head
        cctvCtx.ellipse(w * 0.5, h * (0.45 - state.cctvFigureApproach * 0.05), 34 * scale, 48 * scale, 0.14, 0, Math.PI * 2);
        cctvCtx.fill();
        // Narrow hunched shoulders
        cctvCtx.beginPath();
        cctvCtx.ellipse(w * 0.5, h * 0.78, 86 * scale, 165 * scale, 0, 0, Math.PI * 2);
        cctvCtx.fill();

        // Two pinpoint pale IR eye reflections
        cctvCtx.fillStyle = `rgba(220, 245, 225, ${alpha * 0.9})`;
        cctvCtx.beginPath();
        cctvCtx.arc(w * 0.5 - 11 * scale, h * (0.44 - state.cctvFigureApproach * 0.05), 2.5 * scale, 0, Math.PI * 2);
        cctvCtx.arc(w * 0.5 + 13 * scale, h * (0.45 - state.cctvFigureApproach * 0.05), 2.5 * scale, 0, Math.PI * 2);
        cctvCtx.fill();
      }

      // Scanlines
      cctvCtx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      for (let y = 0; y < h; y += 4) {
        cctvCtx.fillRect(0, y, w, 1.5);
      }

      // Static snow burst on signal drop
      if (isGlitching) {
        for (let i = 0; i < 650; i++) {
          const rx = Math.random() * w;
          const ry = Math.random() * h;
          const g = Math.floor(Math.random() * 200);
          cctvCtx.fillStyle = `rgba(${g}, ${g + 20}, ${g}, 0.55)`;
          cctvCtx.fillRect(rx, ry, 26, 3);
        }
      }

      // CCTV HUD overlays
      cctvCtx.font = '500 20px "JetBrains Mono", monospace';
      cctvCtx.fillStyle = 'rgba(205, 240, 212, 0.86)';
      cctvCtx.fillText(`CAM-11F  UNIT 1104 CORRIDOR`, 28, 44);
      cctvCtx.fillText(`${new Date().toISOString().slice(0, 10)}  ${nowTimeStr(true)}`, 28, 72);

      // Blinking REC dot
      if (Math.floor(now / 600) % 2 === 0) {
        cctvCtx.fillStyle = '#E04238';
        cctvCtx.beginPath();
        cctvCtx.arc(w - 116, 38, 7, 0, Math.PI * 2);
        cctvCtx.fill();
      }
      cctvCtx.fillStyle = 'rgba(235, 245, 238, 0.85)';
      cctvCtx.fillText('REC', w - 98, 45);

      const distM = Math.max(0.2, 6.4 - state.cctvFigureApproach * 6.2).toFixed(1);
      cctvCtx.fillStyle = state.cctvFigureApproach > 0.7 ? '#E8554C' : 'rgba(205, 240, 212, 0.8)';
      cctvCtx.fillText(`MOTION DETECTED · DIST: ${distM}m`, 28, h - 28);

      cctvCtx.restore();
    }
    requestAnimationFrame(drawCctvFrame);
  }
  requestAnimationFrame(drawCctvFrame);

  // ------------------------------------------------------------------------
  // Interactive SVG Floor Plan
  // ------------------------------------------------------------------------
  function inspectFloorRoom(roomId) {
    document.querySelectorAll('.fp-room').forEach((g) => {
      g.classList.toggle('selected', g.dataset.roomId === roomId);
    });
    const info = FLOORPLAN_INFO[roomId];
    if (!info) return;

    const tier = state.epilogue ? 0 : (state.stage >= 3 ? 2 : state.stage >= 1 ? 1 : 0);
    dom.fpInspName.textContent = info.name;
    dom.fpInspDesc.textContent = info.desc[tier] || info.desc[0];
    dom.fpInspMeta.innerHTML = info.meta.map((m) => `<span>${m}</span>`).join('');

    if (roomId === 'void') {
      dom.fpInspEyebrow.textContent = state.stage >= 2 ? '异常空腔警告' : '建筑结构备注';
      if (!state.voidClicked) {
        state.voidClicked = true;
        addDread(9);
        audio.playWallScratch();
        if (state.stage >= 1) {
          pushAgentMessage('您点开了 1104 室的封闭管道井……前三位房客也问过为什么图纸上多出 4.7 平方米。', true);
        }
      } else {
        audio.playPipeTick();
        addDread(2);
      }
    } else {
      dom.fpInspEyebrow.textContent = '空间注释';
      addDread(1.8);
    }
  }

  document.querySelectorAll('.fp-room').forEach((g) => {
    g.addEventListener('click', () => inspectFloorRoom(g.dataset.roomId));
  });

  function updateFloorplanEntity() {
    if (state.epilogue || state.stage < 2) {
      dom.fpMarkerYou.setAttribute('opacity', '0');
      dom.fpMarkerEntity.setAttribute('opacity', '0');
      return;
    }

    dom.fpMarkerYou.setAttribute('opacity', '1');
    dom.fpMarkerEntity.setAttribute('opacity', '1');

    // Determine entity waypoint from dread
    const idx = Math.min(
      ENTITY_WAYPOINTS.length - 1,
      Math.floor(((state.dread - 40) / 55) * ENTITY_WAYPOINTS.length)
    );
    const wp = ENTITY_WAYPOINTS[Math.max(0, idx)];
    const dx = wp.x - 421;
    const dy = wp.y - 184;
    dom.fpMarkerEntity.setAttribute('transform', `translate(${dx}, ${dy})`);
    dom.fpEntityText.textContent = wp.label;

    if (state.stage >= 3) {
      dom.fpVoidLabel.textContent = '未登记隔层';
    } else {
      dom.fpVoidLabel.textContent = '封闭管道井';
    }
  }

  // ------------------------------------------------------------------------
  // Peripheral Vision Text Mutation Engine
  // Words silently warp when the cursor is FAR away, and sometimes snap back
  // when you look right at them (Stage 1–2), until Stage 3 when they refuse!
  // ------------------------------------------------------------------------
  const mutablePhrases = Array.from(document.querySelectorAll('.mutable-phrase'));
  const peripheralWords = Array.from(document.querySelectorAll('.peripheral-word'));

  function updateTextMutations() {
    const st = state.epilogue ? 0 : state.stage;

    // Nav & brand text
    document.querySelectorAll('[data-orig]').forEach((el) => {
      if (el.classList.contains('mutable-phrase') || el.classList.contains('peripheral-word')) return;
      const key = st === 0 ? 'orig' : (el.dataset[`s${st}`] ? `s${st}` : (st >= 3 && el.dataset.s3 ? 's3' : 'orig'));
      const nextText = el.dataset[key] || el.dataset.orig;
      if (el.textContent !== nextText) el.textContent = nextText;
    });

    // Editorial mutable phrases
    mutablePhrases.forEach((el) => {
      if (st === 0) {
        el.textContent = el.dataset.orig;
        el.classList.remove('corrupted');
        return;
      }
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dist = Math.hypot(cx - state.mouse.x, cy - state.mouse.y);

      // In stage 1 & 2, if cursor hovers close (< 130px), it gaslights you by snapping back!
      if (st <= 2 && dist < 130) {
        el.textContent = el.dataset.orig;
        el.classList.remove('corrupted');
      } else {
        const targetText = el.dataset[`s${st}`] || el.dataset.s3 || el.dataset.orig;
        el.textContent = targetText;
        el.classList.add('corrupted');
      }
    });

    // Core spec values
    peripheralWords.forEach((el) => {
      if (st === 0) {
        el.textContent = el.dataset.orig;
        el.classList.remove('mutated');
        return;
      }
      const rect = el.getBoundingClientRect();
      const dist = Math.hypot(rect.left + rect.width / 2 - state.mouse.x, rect.top + rect.height / 2 - state.mouse.y);
      if (st === 1 && dist < 110) {
        el.textContent = el.dataset.orig;
        el.classList.remove('mutated');
      } else {
        const t = el.dataset[`s${st}`] || el.dataset.s3 || el.dataset.orig;
        el.textContent = t;
        el.classList.toggle('mutated', t !== el.dataset.orig);
      }
    });
  }

  // ------------------------------------------------------------------------
  // Atmospheric Fullscreen Canvas:
  // Stage 0: Warm floating sunlit dust motes
  // Stage 2+: Cold drifting ash + subtle peripheral shadow eyes when idle!
  // Stage 3+: Breath condensation fog on screen edges
  // ------------------------------------------------------------------------
  const atmCtx = dom.atmCanvas.getContext('2d');
  let particles = [];
  let idleEyes = null;

  function resizeAtmCanvas() {
    dom.atmCanvas.width = window.innerWidth;
    dom.atmCanvas.height = window.innerHeight;
  }
  resizeAtmCanvas();
  window.addEventListener('resize', resizeAtmCanvas);

  for (let i = 0; i < 38; i++) {
    particles.push({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 0.8 + Math.random() * 1.9,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -0.1 - Math.random() * 0.25,
      a: 0.12 + Math.random() * 0.25,
    });
  }

  function spawnPeripheralEyes() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Place eyes in a dark edge away from cursor
    const corners = [
      { x: 68, y: 120 },
      { x: w - 84, y: 130 },
      { x: 74, y: h - 110 },
      { x: w - 90, y: h - 140 },
    ];
    corners.sort((a, b) =>
      Math.hypot(b.x - state.mouse.x, b.y - state.mouse.y) -
      Math.hypot(a.x - state.mouse.x, a.y - state.mouse.y)
    );
    idleEyes = { x: corners[0].x, y: corners[0].y, alpha: 0, targetAlpha: 0.65 };
  }

  function drawAtmosphere() {
    const w = dom.atmCanvas.width;
    const h = dom.atmCanvas.height;
    atmCtx.clearRect(0, 0, w, h);

    const dreadNorm = state.epilogue ? 0 : state.dread / 100;

    // Floating dust / ash particles
    particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy * (1 + dreadNorm * 1.5);
      if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
      if (p.x < -10) p.x = w + 10;
      if (p.x > w + 10) p.x = -10;

      atmCtx.fillStyle = dreadNorm < 0.35
        ? `rgba(218, 195, 152, ${p.a * (1 - dreadNorm)})`
        : `rgba(175, 182, 178, ${p.a * dreadNorm * 0.7})`;
      atmCtx.beginPath();
      atmCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      atmCtx.fill();
    });

    // Peripheral eyes watching you when mouse sits still in Stage 2+
    const idleMs = Date.now() - state.mouse.lastMove;
    if (!state.epilogue && state.stage >= 2 && idleMs > 3200 && !state.peepholeOpened) {
      if (!idleEyes) spawnPeripheralEyes();
      idleEyes.alpha += (idleEyes.targetAlpha - idleEyes.alpha) * 0.02;
    } else if (idleEyes) {
      // Vanish rapidly the moment cursor moves!
      idleEyes.alpha -= 0.09;
      if (idleEyes.alpha <= 0.01) idleEyes = null;
    }

    if (idleEyes && idleEyes.alpha > 0.01) {
      const { x, y, alpha } = idleEyes;
      const angle = Math.atan2(state.mouse.y - y, state.mouse.x - x);
      const px = Math.cos(angle) * 2.8;
      const py = Math.sin(angle) * 2.2;

      atmCtx.save();
      atmCtx.globalAlpha = alpha;
      // Soft dark shadow halo
      const halo = atmCtx.createRadialGradient(x, y, 4, x, y, 52);
      halo.addColorStop(0, 'rgba(0,0,0,0.75)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      atmCtx.fillStyle = halo;
      atmCtx.beginPath();
      atmCtx.arc(x, y, 52, 0, Math.PI * 2);
      atmCtx.fill();

      // Two pale uncanny eyes tracking cursor
      [-14, 14].forEach((ox) => {
        atmCtx.fillStyle = 'rgba(218, 222, 216, 0.82)';
        atmCtx.beginPath();
        atmCtx.ellipse(x + ox, y, 7.5, 3.6, 0, 0, Math.PI * 2);
        atmCtx.fill();

        atmCtx.fillStyle = '#080909';
        atmCtx.beginPath();
        atmCtx.arc(x + ox + px, y + py, 2.6, 0, Math.PI * 2);
        atmCtx.fill();
      });
      atmCtx.restore();
    }

    // Subtle cold breath condensation pulsing near bottom center in Stage 3+
    if (!state.epilogue && state.stage >= 3 && !state.peepholeOpened) {
      const breath = (Math.sin(Date.now() * 0.0018) + 1) * 0.5;
      const grad = atmCtx.createRadialGradient(w * 0.5, h * 0.92, 20, w * 0.5, h * 0.92, w * 0.34);
      grad.addColorStop(0, `rgba(195, 208, 205, ${0.03 + breath * 0.055})`);
      grad.addColorStop(1, 'rgba(195, 208, 205, 0)');
      atmCtx.fillStyle = grad;
      atmCtx.fillRect(0, h * 0.45, w, h * 0.55);
    }

    requestAnimationFrame(drawAtmosphere);
  }
  requestAnimationFrame(drawAtmosphere);

  window.addEventListener('pointermove', (e) => {
    state.mouse.x = e.clientX;
    state.mouse.y = e.clientY;
    state.mouse.lastMove = Date.now();
    if (state.stage >= 1 && !state.epilogue) {
      updateTextMutations();
    }
  }, { passive: true });

  // ------------------------------------------------------------------------
  // Interactive Concierge Chat (「栖隅管家 · 小陈」 -> Hijacked by 1104室)
  // ------------------------------------------------------------------------
  function setQuickReplies(list) {
    dom.chatQuickReplies.innerHTML = '';
    list.forEach((text) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-chip';
      btn.textContent = text;
      btn.addEventListener('click', () => handleUserChat(text));
      dom.chatQuickReplies.appendChild(btn);
    });
  }

  function pushMessage(text, sender = 'agent') {
    const el = document.createElement('div');
    el.className = `chat-msg ${sender}`;
    el.innerHTML = `${text}<span class="chat-msg-time">${nowTimeStr()}</span>`;
    dom.chatMessages.appendChild(el);
    dom.chatMessages.scrollTop = dom.chatMessages.scrollHeight;
  }

  function pushAgentMessage(text, isEntity = false) {
    pushMessage(text, isEntity ? 'entity' : 'agent');
    audio.playChatChime(isEntity || state.stage >= 2);
    if (!state.chatOpen) {
      state.unreadCount += 1;
      dom.chatUnread.textContent = String(state.unreadCount);
      dom.chatUnread.classList.remove('hidden');
    }
  }

  function openChat() {
    state.chatOpen = true;
    dom.chatDrawer.classList.remove('closed');
    state.unreadCount = 0;
    dom.chatUnread.classList.add('hidden');
    dom.chatMessages.scrollTop = dom.chatMessages.scrollHeight;
  }

  function closeChat() {
    state.chatOpen = false;
    dom.chatDrawer.classList.add('closed');
  }

  dom.chatToggleBtn.addEventListener('click', () => {
    if (state.chatOpen) closeChat();
    else openChat();
  });
  dom.chatCloseBtn.addEventListener('click', closeChat);

  function handleUserChat(rawText) {
    const text = rawText.trim();
    if (!text) return;
    pushMessage(text, 'user');
    addDread(4.5);

    setTimeout(() => {
      const namePrefix = state.visitorName ? `${state.visitorName}，` : '';
      const lower = text.toLowerCase();

      if (state.epilogue) {
        pushAgentMessage(`${namePrefix}您已经入住 1104 室了，好好休息吧。`, false);
        return;
      }

      if (text.includes('镜子') || text.includes('影子') || text.includes('谁')) {
        pushAgentMessage(
          `${namePrefix}客厅的落地镜是从 2021 年留下来的。房东交代过，如果镜子里出现多出来的人，假装没看见就好——可惜您已经盯着看了 ${Math.max(12, Math.floor(state.roomTime.living))} 秒。`,
          state.stage >= 2
        );
        setQuickReplies(['前面的租客去哪了？', '为什么门锁显示异常？', '我要离开这个网页']);
      } else if (text.includes('租客') || text.includes('出过事') || text.includes('管道井')) {
        pushAgentMessage(
          `周明月、陆辰、许念安……系统里他们确实都签了约，但物业门禁从没记录过他们搬出 3 号楼。您现在所在的分辨率 ${window.innerWidth}×${window.innerHeight}，和许小姐最后一次登录时很像。`,
          true
        );
        setQuickReplies(['你真的是管家小陈吗？', '通过猫眼看看门外', '我要关掉页面']);
      } else if (text.includes('小陈') || text.includes('你是谁')) {
        dom.chatAgentName.textContent = '1104室 · 门内';
        dom.chatAgentStatus.textContent = '小陈已离线 412 天 · 正在看着你';
        pushAgentMessage(
          `小陈去年十一月带完最后一次夜班看房后就没再下过 11 楼。${namePrefix}现在和你打字的是我。门外很冷，别让我一直站在猫眼外面。`,
          true
        );
        audio.playDoorKnocks(2, false);
        setQuickReplies(['打开猫眼查看', '不要过来']);
      } else if (text.includes('离开') || text.includes('退出') || text.includes('关掉') || text.includes('不要过来')) {
        pushAgentMessage(
          `现在是 ${nowTimeStr()}。您已经在 1104 室停留了 ${formatDuration(state.elapsedSec)}。门栓是从里面反锁的——您确定关掉浏览器，就能离开这里吗？`,
          true
        );
        triggerSubliminal('出 不 去', 90);
        setQuickReplies(['打开猫眼查看', '镜子里的人是谁？']);
      } else if (text.includes('猫眼')) {
        openPeepholeClimax();
      } else if (state.stage === 0) {
        pushAgentMessage(
          `您好！这套 1104 室目前空置，随时可以安排午后采光最好的时段看房。您对户型或者租期有什么特别要求吗？`,
          false
        );
        setQuickReplies(['这套房子为什么性价比这么高？', '可以看看户型图里的管道井吗？', '历史租客评价真实吗？']);
      } else if (state.stage === 1) {
        pushAgentMessage(
          `这套房子非常安静……只是最近系统偶发显示同时有两位访客在线，可能是缓存延迟。您觉得客厅那面大镜子怎么样？`,
          false
        );
        setQuickReplies(['镜子里好像有人影？', '这房子出过事吗？', '管道井为什么那么大？']);
      } else {
        pushAgentMessage(
          `${namePrefix}别再打字了。你听见衣柜里面轻轻敲木板的声音了吗？它就在你身后半步。`,
          true
        );
        audio.playWallScratch();
        setQuickReplies(['打开猫眼查看', '你真的是管家小陈吗？']);
      }
    }, 650 + Math.random() * 450);
  }

  dom.chatInputForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = dom.chatInput.value;
    dom.chatInput.value = '';
    handleUserChat(val);
  });

  // Initial benign chat greeting
  pushMessage('您好，我是翠微里片区专属管家小陈。1104 室目前可直接签约入住，有任何问题随时问我。', 'agent');
  setQuickReplies(['这套房子采光怎么样？', '近期可以看房吗？', '历史租客评价真实吗？']);

  // ------------------------------------------------------------------------
  // Booking Form & Interactive Traps
  // ------------------------------------------------------------------------
  // Set default date to tomorrow
  const tomorrow = new Date(Date.now() + 86400000);
  dom.visitDate.value = tomorrow.toISOString().slice(0, 10);

  dom.visitorName.addEventListener('input', () => {
    state.visitorName = dom.visitorName.value.trim();
    if (state.visitorName) {
      $('rev-you-name').textContent = `${state.visitorName}（当前访客）`;
    }
  });

  dom.bookingForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (state.epilogue) {
      showToast('您已经入住 1104 室，无需重复预约。');
      return;
    }

    if (state.stage >= 3) {
      openPeepholeClimax();
      return;
    }

    const name = dom.visitorName.value.trim() || '您';
    addDread(10);
    if (state.stage === 0) {
      showToast(`已收到 ${name} 的看房预约，管家小陈将尽快确认。`);
      pushAgentMessage(`已收到您的看房意向。对了，1104 室的密码锁刚刚自动生成了您的临时指纹——很奇怪，我还没点确认呢。`, false);
    } else {
      showToast('预约异常：系统显示您已在 1104 室屋内，无需线下带看。', 4500);
      audio.playDoorLatch();
      triggerScreenTremor();
      pushAgentMessage(`${name}，预约单自己变成了「已入住」。您能听到门口有敲门声吗？`, true);
    }
  });

  dom.peepholeTriggerBtn.addEventListener('click', openPeepholeClimax);

  // Favorite & Share buttons with subtle horror twist
  $('fav-btn').addEventListener('click', function () {
    this.classList.add('saved');
    if (state.stage >= 2 && !state.epilogue) {
      $('fav-text').textContent = '已被 1104 室标记';
      showToast('无法取消收藏：该房源已绑定您的当前终端。');
      addDread(4);
    } else {
      $('fav-text').textContent = '已收藏';
      showToast('已将翠微里 1104 室加入心愿单');
      addDread(2);
    }
  });

  $('share-btn').addEventListener('click', () => {
    if (state.stage >= 2 && !state.epilogue) {
      showToast('分享失败：这里只能由你一个人看见。');
      audio.playPipeTick();
      addDread(4);
    } else {
      showToast('房源链接已复制');
    }
  });

  // ------------------------------------------------------------------------
  // Stage Transition & World Sync Engine
  // ------------------------------------------------------------------------
  function computeStage(dread) {
    if (dread < 20) return 0;
    if (dread < 42) return 1;
    if (dread < 68) return 2;
    if (dread < 90) return 3;
    return 4;
  }

  function logDevToolsClues(stage) {
    if (stage <= state.consoleLoggedStage) return;
    state.consoleLoggedStage = stage;
    if (stage === 0) {
      console.log('%c[QIYU API] Loaded listing #QY-2026-1104 (翠微里 3号楼 1104室)', 'color:#2C4A3E;font-weight:bold');
    } else if (stage === 1) {
      console.warn('[QIYU SYNC] Warning: duplicate active session detected in room_id=1104 (origin: local_mirror)');
    } else if (stage === 2) {
      console.warn('%c// 别查源码了。1104室的水电表从2021年11月就没有停过，但房东早就不在了。', 'color:#C98A3A;font-size:13px');
    } else if (stage === 3) {
      console.error('%c[ERR_CONTAINMENT] 谁在修改 DOM？我没有写那个 4.7㎡ 的管道井……它在看着你的控制台。', 'color:#E04238;font-size:14px;font-weight:bold');
    }
  }

  function syncWorldToDread() {
    const dreadNorm = state.epilogue ? 0 : state.dread / 100;
    document.documentElement.style.setProperty('--dread', dreadNorm.toFixed(3));
    audio.setDread(dreadNorm, state.epilogue);

    dom.devDreadVal.textContent = `${Math.round(state.dread)}%`;

    const nextStage = state.epilogue ? 0 : computeStage(state.dread);
    const stageChanged = nextStage !== state.stage;
    state.stage = nextStage;
    dom.body.dataset.stage = String(state.stage);
    dom.devStageVal.textContent = String(state.stage);

    updatePhotoCreepyBlend();
    updateTextMutations();
    updateFloorplanEntity();
    logDevToolsClues(state.stage);

    // Real-time telemetry updates
    dom.telTime.textContent = formatDuration(state.elapsedSec);
    if (state.dread >= 40) {
      const dist = Math.max(0.3, 14.0 - ((state.dread - 40) / 60) * 13.7);
      dom.telDist.textContent = `${dist.toFixed(1)} m`;
      dom.telLock.textContent = state.dread >= 70 ? '内侧反锁（已失效）' : '已从门外轻触';
    }

    if (!stageChanged && !state.epilogue) return;

    applyStageContent(state.stage);
  }

  function applyStageContent(st) {
    if (state.epilogue) return;

    // Update current room captions/badges/hotspots
    renderRoom(state.currentRoom);

    if (st === 0) {
      document.title = '栖隅 QIYU · 翠微里 3号楼 1104室 精选房源';
      dom.liveViewerText.textContent = '1 位访客正在浏览';
      $('listing-updated').textContent = '今日核验在租';
      dom.tabCctv.classList.add('hidden-tab');
      dom.dwellTelemetry.classList.add('hidden-telemetry');
      dom.peepholeTriggerBtn.classList.add('hidden-btn');
      $('log-secret-row').classList.add('hidden-row');
      ['rev-follow-1', 'rev-follow-2', 'rev-follow-3', 'review-you'].forEach((id) =>
        $(id).classList.add('hidden-followup')
      );
      dom.priceAmount.textContent = '¥ 4,800';
      dom.priceUnit.textContent = '/ 月';
      dom.priceTerms.textContent = '押一付三 · 无中介费';
      dom.landlordName.textContent = '林女士 · 业主直租';
      dom.landlordStatus.textContent = '实名认证 · 平均 3 分钟内回复';
      dom.bookSubmitBtn.textContent = '预约免费线下看房';
    }

    if (st >= 1) {
      document.title = '栖隅 · 1104室（2人正在浏览）';
      dom.liveViewerText.textContent = '2 位访客正在浏览 · 另一位在客厅';
      $('listing-updated').textContent = '最后巡检：3 分钟前';
      $('stay-1').textContent = '2023.04 入住 · 未办理退租';
      $('stay-1').classList.add('badge-cursed');
      $('rev-follow-1').classList.remove('hidden-followup');
      $('amen-mirror-desc').textContent = '2.1m 落地镜（房东嘱咐：不可移动或遮盖）';
      $('amen-sound-desc').textContent = '极度安静，偶有墙体内部轻响';

      if (!state.chatStageTriggered.has(1)) {
        state.chatStageTriggered.add(1);
        pushAgentMessage('您好，系统提示您正在 1104 室页面停留。这套房子的午后光线很特别，您有仔细看客厅左侧那面镜子吗？', false);
      }
    }

    if (st >= 2) {
      document.title = '1104室 · 你看见它了吗';
      dom.liveViewerText.textContent = '2 位访客 · 另一位正看着客厅镜子';
      dom.tabCctv.classList.remove('hidden-tab');
      dom.dwellTelemetry.classList.remove('hidden-telemetry');
      $('log-secret-row').classList.remove('hidden-row');
      $('maintenance-summary').textContent = '查看近三年物业巡检与水电抄表记录 (4条 · 含1条封存)';
      $('stay-2').textContent = '2024.09 入住 · 失联';
      $('stay-2').classList.add('badge-cursed');
      $('rev-follow-2').classList.remove('hidden-followup');
      $('amen-lock-desc').textContent = '最近开锁记录：内侧反锁，刚刚';
      $('amen-lock-desc').classList.add('ominous');
      $('amen-closet-desc').textContent = '门板无法完全闭合，紧邻未登记管道井';
      $('amen-closet-desc').classList.add('ominous');

      dom.priceAmount.textContent = '¥ 0';
      dom.priceUnit.textContent = '/ 无需租金';
      dom.priceTerms.textContent = '只要求长期留下';
      dom.landlordStatus.textContent = '一直在线 · 正在浏览您的画面';
      dom.bookSubmitBtn.textContent = '立即确认今晚入住';
      dom.peepholeTriggerBtn.classList.remove('hidden-btn');

      if (!state.chatStageTriggered.has(2)) {
        state.chatStageTriggered.add(2);
        audio.playFootstepSequence();
        showToast('相册已自动接入：04 · 11楼走廊实时监控', 4200);
        pushAgentMessage(
          `您在 1104 室页面停留已经超过 ${Math.floor(state.elapsedSec)} 秒了……另外，11 楼走廊的实时监控刚刚自己接通了，门口好像站着人。`,
          true
        );
        setQuickReplies(['镜子里那个影子是谁？', '前面的租客去哪了？', '打开猫眼查看']);
      }
    }

    if (st >= 3) {
      document.title = '别回头 · 它在 1104 室门后';
      dom.liveViewerText.textContent = '2 位访客 · 另一位就在你身后';
      $('listing-title').textContent = '翠微里 3号楼 1104室 · 门已从里面反锁';
      $('listing-subtitle').textContent = '前三位租客从未搬离 · 4.7㎡ 墙内空腔检测到微弱心跳';
      $('stay-3').textContent = '2025.11 入住 · 仍在屋内';
      $('stay-3').classList.add('badge-cursed');
      $('rev-follow-3').classList.remove('hidden-followup');
      $('review-you').classList.remove('hidden-followup');
      $('rev-you-meta').textContent = `终端 ${window.innerWidth}×${window.innerHeight} · 登录于 ${nowTimeStr()} · 门锁已留缝`;

      dom.priceAmount.textContent = '已付清';
      dom.priceUnit.textContent = '';
      dom.priceTerms.textContent = '租期：永久';
      dom.landlordName.textContent = '林女士（2021年已故）';
      dom.landlordStatus.textContent = '正在 1104 室主卧衣柜内';
      dom.bookSubmitBtn.textContent = '打开 1104 室的防盗门';
      dom.bookingFootnote.textContent = '钥匙已经放在你身侧了。不要回头看。';

      dom.chatAgentName.textContent = '1104室';
      dom.chatAgentStatus.textContent = '小陈已离线 412 天 · 距离你不足 1 米';
      dom.chatBtnLabel.textContent = '1104室 · 正在输入';

      if (!state.chatStageTriggered.has(3)) {
        state.chatStageTriggered.add(3);
        triggerSubliminal('不要回头', 95);
        triggerScreenTremor();
        audio.playDoorKnocks(3, false);
        openChat();
        pushAgentMessage(
          `${state.visitorName ? state.visitorName + '，' : ''}别再往下翻了。你听见敲门声了吗？我就在防盗门外面，从猫眼看我一眼吧。`,
          true
        );
        setQuickReplies(['打开猫眼查看', '你到底是谁？', '我要关掉网页']);
      }
    }

    if (st >= 4 && !state.peepholeOpened && !state.climaxTriggered) {
      document.title = '开 门';
      // Automatically draw the user into the peephole sequence after a tense beat
      setTimeout(() => {
        if (state.stage >= 4 && !state.peepholeOpened && !state.epilogue) {
          openPeepholeClimax();
        }
      }, 2800);
    }
  }

  // ------------------------------------------------------------------------
  // Climax: Interactive Door Peephole Nightmare -> Uncanny Sunlit Epilogue
  // ------------------------------------------------------------------------
  let peepClockTimer = null;

  function openPeepholeClimax() {
    if (state.peepholeOpened || state.epilogue) return;
    state.peepholeOpened = true;
    closeChat();
    dom.devPanel.classList.add('hidden');
    dom.peepholeModal.classList.add('open');
    dom.peepholeModal.setAttribute('aria-hidden', 'false');
    dom.peepholeGlass.classList.remove('entity-present');
    dom.peepholeBlackout.classList.remove('on');
    dom.peepholeCaption.textContent = '门外走廊的感应灯闪烁了一下。空无一人……';
    $('peephole-actions').style.visibility = 'hidden';

    peepClockTimer = setInterval(() => {
      dom.peepholeClock.textContent = nowTimeStr(true);
    }, 500);
    dom.peepholeClock.textContent = nowTimeStr(true);

    // Subtle fisheye parallax with cursor
    const onMove = (e) => {
      const rx = (e.clientX / window.innerWidth - 0.5) * -14;
      const ry = (e.clientY / window.innerHeight - 0.5) * -14;
      dom.peepholeHallImg.style.transform = `translate(${rx}px, ${ry}px) scale(1.06)`;
      dom.peepholeEntityImg.style.transform = `translate(${rx * 1.3}px, ${ry * 1.3}px) scale(1.04)`;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    dom.peepholeModal._cleanupMove = () => window.removeEventListener('pointermove', onMove);

    // Sequence:
    // 1.2s: Heavy 3 knocks on door
    setTimeout(() => {
      audio.playDoorKnocks(3, true);
      dom.peepholeCaption.textContent = '咚…… 咚…… 咚…… 敲门声就在防盗门外。';
    }, 1100);

    // 2.9s: Corridor light cuts completely black for 1.3s
    setTimeout(() => {
      dom.peepholeBlackout.classList.add('on');
      dom.peepholeCaption.textContent = '走廊的感应灯灭了。';
    }, 2800);

    // 4.1s: Light flickers back on — THE ENTITY IS PRESSED RIGHT AGAINST THE PEEPHOLE GLASS!
    setTimeout(() => {
      dom.peepholeGlass.classList.add('entity-present');
      dom.peepholeBlackout.classList.remove('on');
      audio.playDoorLatch();
      triggerScreenTremor();
      dom.peepholeCaption.textContent = '它把脸贴在了猫眼玻璃上。它知道你正在往外看。';
      $('peephole-actions').style.visibility = 'visible';
    }, 4100);
  }

  function executeClimaxScare(choiceText) {
    if (state.climaxTriggered) return;
    state.climaxTriggered = true;
    $('peephole-actions').style.visibility = 'hidden';
    dom.peepholeCaption.textContent = choiceText;

    // The most terrifying trick in horror: 1.4 seconds of complete dead silence & blackout
    audio.dropToDeadSilence(1.35);
    setTimeout(() => {
      dom.peepholeBlackout.classList.add('on');
    }, 450);

    // Climax visceral scare cut (0.95s)
    setTimeout(() => {
      dom.scareCaption.textContent = state.visitorName ? `${state.visitorName}，我看见你了` : '我看见你了';
      dom.climaxScare.classList.add('active');
      audio.playClimaxSting();
    }, 1850);

    // Cut cleanly to dead-calm, sunlit, bright Stage 0 EPILOGUE!
    setTimeout(() => {
      dom.climaxScare.classList.remove('active');
      dom.peepholeModal.classList.remove('open');
      dom.peepholeModal.setAttribute('aria-hidden', 'true');
      clearInterval(peepClockTimer);
      if (dom.peepholeModal._cleanupMove) dom.peepholeModal._cleanupMove();
      enterEpilogue();
    }, 2850);
  }

  dom.peepholeLeanBtn.addEventListener('click', () => {
    executeClimaxScare('你凑近了猫眼——门把手突然向下压了下去……');
  });

  dom.peepholeLockBtn.addEventListener('click', () => {
    executeClimaxScare('你伸手去拧反锁旋钮——却摸到了一只冰冷的手，是从门内伸出来的……');
  });

  function enterEpilogue() {
    state.epilogue = true;
    state.dread = 0;
    state.stage = 0;
    dom.body.dataset.stage = '0';
    dom.body.classList.add('epilogue-mode');
    document.documentElement.style.setProperty('--dread', '0');
    audio.setDread(0, true);

    // Restore sunlit pristine UI — EXCEPT the chilling irreversible signs that YOU moved in
    document.title = '栖隅 QIYU · 欢迎回家（1104室）';
    dom.liveViewerText.textContent = '0 位访客（您已在 1104 室内）';
    $('listing-title').textContent = '翠微里 3号楼 1104室 · 午后光影侘寂两居';
    $('listing-subtitle').textContent = '静安西路 408 弄 · 欢迎回家，新住户已完成入住登记';
    $('listing-updated').textContent = '房源状态：已由您承租';

    dom.tabCctv.classList.add('hidden-tab');
    dom.dwellTelemetry.classList.add('hidden-telemetry');
    dom.peepholeTriggerBtn.classList.add('hidden-btn');
    dom.replayBtn.classList.remove('hidden-btn');

    dom.priceAmount.textContent = '已入住';
    dom.priceUnit.textContent = '';
    dom.priceTerms.textContent = '永久有效 · 不可退租';
    dom.landlordName.textContent = '林女士 · 业主直租';
    dom.landlordStatus.textContent = '很高兴您留下来陪我们';
    dom.bookSubmitBtn.textContent = '您已在 1104 室内';
    dom.bookingFootnote.textContent = '午后阳光很好。只是从今天起，不要再照客厅的落地镜。';

    dom.chatAgentName.textContent = '栖隅管家 · 小陈';
    dom.chatAgentStatus.textContent = '在线 · 祝您居住愉快';
    dom.chatBtnLabel.textContent = '在线管家 · 小陈';

    // Hide the horrifying followups EXCEPT your own permanent tenant registration!
    ['rev-follow-1', 'rev-follow-2', 'rev-follow-3'].forEach((id) => $(id).classList.add('hidden-followup'));
    $('review-you').classList.remove('hidden-followup');
    $('rev-you-name').textContent = state.visitorName ? `${state.visitorName}（第 4 位住户）` : '你（第 4 位住户）';
    $('stay-you').textContent = `今日 ${nowTimeStr()} 入住 · 不可退租`;
    $('rev-you-body').textContent = '非常温柔的房子，下午三四点阳光照在亚麻窗帘上特别治愈。以后我也会一直留在这里。';

    renderRoom('living');
    updateTextMutations();
    updateFloorplanEntity();
    window.scrollTo({ top: 0, behavior: 'smooth' });

    setTimeout(() => {
      showToast('欢迎回家 · 翠微里 1104 室已为您完成入住登记。', 6000);
    }, 600);
  }

  // Replay button
  dom.replayBtn.addEventListener('click', () => {
    window.location.reload();
  });

  // ------------------------------------------------------------------------
  // Tab Visibility Awareness & Clipboard Trap
  // ------------------------------------------------------------------------
  document.addEventListener('visibilitychange', () => {
    if (state.epilogue) return;
    if (document.hidden) {
      state.tabLeftAt = Date.now();
      if (state.stage >= 1) {
        document.title = '别走 · 回来再看一眼';
      }
    } else if (state.tabLeftAt) {
      const awaySec = Math.max(1, Math.round((Date.now() - state.tabLeftAt) / 1000));
      state.tabLeftAt = null;
      state.tabReturnCount += 1;
      if (state.stage >= 1) {
        addDread(6);
        showToast(`你刚才切出去的 ${awaySec} 秒里，客厅镜子里的影子动了一下。`, 4500);
        pushAgentMessage(`欢迎回来。你离开屏幕的那 ${awaySec} 秒，1104 室的衣柜门又开大了一点。`, true);
      }
    }
  });

  document.addEventListener('copy', (e) => {
    if (state.stage >= 1 && !state.epilogue) {
      e.preventDefault();
      const hiddenNote = '不要离开 1104 室。镜子里的人已经记住你的样子了。';
      if (e.clipboardData) e.clipboardData.setData('text/plain', hiddenNote);
      showToast('文字带不走的。');
      addDread(3);
    }
  });

  // Subtle scroll resistance / whisper when trying to flee back to top in Stage 3
  let lastScrollY = window.scrollY;
  let fleeWarningShown = false;
  window.addEventListener('scroll', () => {
    const curY = window.scrollY;
    if (!state.epilogue && state.stage >= 3 && curY < 160 && lastScrollY > 450 && !fleeWarningShown) {
      fleeWarningShown = true;
      showToast('别往上翻了，玄关的防盗门已经从内侧反锁。', 4000);
      audio.playDoorLatch();
      triggerSubliminal('门 锁 了', 75);
    }
    lastScrollY = curY;
  }, { passive: true });

  // ------------------------------------------------------------------------
  // Main Escalation Clock (1Hz)
  // Smooth natural arc (~150s pure dwell, faster with active exploration)
  // ------------------------------------------------------------------------
  setInterval(() => {
    if (state.epilogue || state.peepholeOpened) return;

    state.elapsedSec += 1;
    state.roomTime[state.currentRoom] = (state.roomTime[state.currentRoom] || 0) + 1;

    // Gentle, steadily accelerating dread curve
    // First 16 seconds stay serene (~0.95/sec -> crosses Stage 1 around ~21s)
    // After that ~0.68/sec so the user has room to notice details and feel mounting dread
    const baseRate = state.elapsedSec < 18 ? 0.92 : 0.66;
    addDread(baseRate);

    // Random subtle subliminal micro-flash in Stage 2.5 - 3.5
    if (state.dread > 56 && state.dread < 92 && Math.random() < 0.032) {
      const words = ['别回头', '镜子里有人', '衣柜开了', '不要关网页', '门外有声音'];
      triggerSubliminal(words[Math.floor(Math.random() * words.length)], 70);
    }

    // Random subtle photo glitch flicker in Stage 2+
    if (state.stage >= 2 && state.currentRoom !== 'cctv' && Math.random() < 0.08) {
      dom.photoViewport.classList.add('glitch-snap');
      setTimeout(() => dom.photoViewport.classList.remove('glitch-snap'), 130);
    }
  }, 1000);

  // ------------------------------------------------------------------------
  // Discreet Experience Control Panel (Click tiny v1.1.04 in footer)
  // ------------------------------------------------------------------------
  dom.secretDevToggle.addEventListener('click', () => {
    dom.devPanel.classList.toggle('hidden');
  });
  dom.devClose.addEventListener('click', () => {
    dom.devPanel.classList.add('hidden');
  });
  dom.devPanel.querySelectorAll('[data-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = Number(btn.dataset.jump);
      if (state.epilogue) {
        dom.body.classList.remove('epilogue-mode');
        state.epilogue = false;
        state.peepholeOpened = false;
        state.climaxTriggered = false;
      }
      state.dread = target;
      state.stage = -1; // force stage refresh
      syncWorldToDread();
      if (target >= 90) {
        openPeepholeClimax();
      }
    });
  });

  // Initial render
  renderRoom('living');
  syncWorldToDread();
})();
