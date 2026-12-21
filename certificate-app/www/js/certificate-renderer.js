/**
 * High-resolution 1920x1080 Certificate Renderer
 * Faithfully reproduces the Euphoria Live Classes certificate template
 * with exactly 3 dynamic fields: studentName, courseName, issueDate.
 */
(function (global) {
  const CERT_WIDTH = 1920;
  const CERT_HEIGHT = 1080;

  let cachedAssets = null;

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
      img.src = src;
    });
  }

  async function ensureReady() {
    if (document.fonts && document.fonts.ready) {
      await Promise.allSettled([
        document.fonts.load('400 118px "AladinCert"'),
        document.fonts.load('400 128px "AlexBrushCert"'),
        document.fonts.load('400 40px "PoppinsCert"'),
        document.fonts.load('700 72px "PoppinsCert"'),
      ]);
      await document.fonts.ready;
    }
    if (!cachedAssets) {
      const [logo, signature] = await Promise.all([
        loadImage('assets/logo.png'),
        loadImage('assets/signature.png'),
      ]);
      cachedAssets = { logo, signature };
    }
    return cachedAssets;
  }

  /**
   * Draw the geometric coral-pink Art-Deco corner ribbon in top-left corner.
   * For bottom-right, canvas is rotated 180 degrees around center.
   */
  function drawCornerArt(ctx) {
    const fill = '#E76589';
    const stroke = '#111111';
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'miter';

    const bars = [
      // Top outer horizontal bar (x=0..302, y=0..18)
      [
        [0, 0],
        [302, 0],
        [302, 18],
        [0, 18],
      ],
      // Left outer vertical bar (x=0..18, y=0..302)
      [
        [0, 0],
        [18, 0],
        [18, 302],
        [0, 302],
      ],
      // Second horizontal bar with angled right tip
      [
        [0, 45],
        [200, 45],
        [180, 62],
        [0, 62],
      ],
      // Second vertical bar with angled bottom tip
      [
        [45, 0],
        [62, 0],
        [62, 200],
        [45, 180],
      ],
      // Inner short horizontal bar
      [
        [45, 95],
        [145, 95],
        [127, 112],
        [45, 112],
      ],
      // Inner short vertical bar
      [
        [95, 45],
        [112, 45],
        [112, 145],
        [95, 127],
      ],
    ];

    for (const poly of bars) {
      ctx.beginPath();
      ctx.moveTo(poly[0][0], poly[0][1]);
      for (let i = 1; i < poly.length; i++) {
        ctx.lineTo(poly[i][0], poly[i][1]);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Draw scalloped rosette + dark red ribbon tails + circular logo emblem.
   */
  function drawRosetteAndLogo(ctx, logoImg) {
    const cx = 276;
    const cy = 242;

    // 1. Left & right dark red ribbon tails
    ctx.save();
    ctx.fillStyle = '#8E140F';

    // Left ribbon tail
    ctx.beginPath();
    ctx.moveTo(168, 355);
    ctx.lineTo(274, 385);
    ctx.lineTo(214, 595);
    ctx.lineTo(177, 528);
    ctx.lineTo(104, 554);
    ctx.closePath();
    ctx.fill();

    // Right ribbon tail
    ctx.beginPath();
    ctx.moveTo(278, 385);
    ctx.lineTo(384, 355);
    ctx.lineTo(448, 554);
    ctx.lineTo(374, 528);
    ctx.lineTo(336, 595);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. Scalloped outer rosette (#B7BDF1)
    ctx.save();
    ctx.fillStyle = '#B7BDF1';
    const numLobes = 14;
    const outerR = 192;
    const lobeRadius = 47;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - 22, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < numLobes; i++) {
      const angle = (i / numLobes) * Math.PI * 2 - Math.PI / 2;
      const lx = cx + Math.cos(angle) * (outerR - 37);
      const ly = cy + Math.sin(angle) * (outerR - 37);
      ctx.beginPath();
      ctx.arc(lx, ly, lobeRadius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 3. Clipped circular logo (hiding outer gold rim cleanly)
    const logoRadius = 146;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, logoRadius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    const drawSize = logoRadius * 2.24;
    ctx.drawImage(logoImg, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
    ctx.restore();
  }

  /**
   * Draw subtle crossed baking whisk + rolling pin watermark icon.
   */
  function drawWhiskWatermark(ctx) {
    ctx.save();
    ctx.translate(570, 118);
    ctx.strokeStyle = 'rgba(130, 125, 145, 0.22)';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Rolling pin tilted -45 deg
    ctx.save();
    ctx.rotate(-Math.PI / 4);
    ctx.strokeRect(-68, -16, 136, 32);
    ctx.strokeRect(-98, -7, 30, 14);
    ctx.strokeRect(68, -7, 30, 14);
    ctx.restore();

    // Whisk tilted -45 deg (length along Y crosses rolling pin along X cleanly at 90 deg)
    ctx.save();
    ctx.rotate(-Math.PI / 4);
    ctx.beginPath();
    ctx.roundRect(-10, 22, 20, 76, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -28, 28, 52, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -28, 15, 50, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.lineTo(0, -80);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  /**
   * Draw faded circular logo watermark in the background of the main body.
   */
  function drawCenterWatermark(ctx, logoImg) {
    const cx = 1135;
    const cy = 515;
    const r = 445;
    ctx.save();
    ctx.globalAlpha = 0.095;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    const size = r * 2.24;
    ctx.drawImage(logoImg, cx - size / 2, cy - size / 2, size, size);
    ctx.restore();
  }

  /**
   * Wrap text into at most `maxLines` lines fitting `maxWidth`.
   */
  function wrapLines(ctx, text, maxWidth) {
    const words = text.trim().split(/\s+/);
    if (words.length === 0) return [''];
    const lines = [];
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = current + ' ' + words[i];
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
    return lines;
  }

  async function renderCertificate(canvas, data) {
    const assets = await ensureReady();
    canvas.width = CERT_WIDTH;
    canvas.height = CERT_HEIGHT;
    const ctx = canvas.getContext('2d');

    const studentName = (data.studentName || '').trim() || 'Student Name';
    const courseName = (data.courseName || '').trim() || '15 Days Baking Diploma Course';
    const issueDate = (data.issueDate || '').trim() || '21st Dec 2026';

    // 1. Base background (#F6E3FF)
    ctx.fillStyle = '#F6E3FF';
    ctx.fillRect(0, 0, CERT_WIDTH, CERT_HEIGHT);

    // 2. Watermarks (under text)
    drawCenterWatermark(ctx, assets.logo);
    drawWhiskWatermark(ctx);

    // 3. Top-left & Bottom-right corner Art-Deco lines
    drawCornerArt(ctx);
    ctx.save();
    ctx.translate(CERT_WIDTH, CERT_HEIGHT);
    ctx.rotate(Math.PI);
    drawCornerArt(ctx);
    ctx.restore();

    // 4. Left rosette badge & ribbon
    drawRosetteAndLogo(ctx, assets.logo);

    // 5. Left registration numbers & CEO signature
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#111111';

    ctx.font = '700 28px "PoppinsCert", sans-serif';
    ctx.fillText('Udyam Reg. No.', 265, 642);
    ctx.fillText('UDYAM-WB-06-0004608', 265, 682);
    ctx.fillText('Shop Act Reg. No.', 265, 725);
    ctx.fillText('DJ01021N2021000049', 265, 765);

    // Signature image
    const sigW = 148;
    const sigH = (assets.signature.height / assets.signature.width) * sigW;
    ctx.drawImage(assets.signature, 265 - sigW / 2, 795, sigW, sigH);

    ctx.font = '700 29px "PoppinsCert", sans-serif';
    ctx.fillText('MONALISA S', 265, 976);
    ctx.font = '400 24px "PoppinsCert", sans-serif';
    ctx.fillStyle = '#222222';
    ctx.fillText('CEO & Founder', 265, 1012);
    ctx.restore();

    // 6. Main Header & Right Body Content (centered at x = 1235)
    const centerX = 1235;
    ctx.save();
    ctx.textAlign = 'center';

    // Academy Heading
    ctx.fillStyle = '#891512';
    ctx.font = '400 116px "AladinCert", Georgia, serif';
    ctx.fillText('Euphoria Live Classes', centerX, 152);

    // Subheadings
    ctx.fillStyle = '#181818';
    ctx.font = '400 48px "PoppinsCert", sans-serif';
    ctx.fillText('E-Learning Academy for Vocational Courses', centerX, 224);

    ctx.font = '400 37px "PoppinsCert", sans-serif';
    ctx.fillText('E-Mail: info@euphorialiveclasses.com  M: 7001770056', centerX, 282);
    ctx.fillText('Website: www.euphorialiveclasses.com', centerX, 336);

    // Certificate of Achievement
    ctx.fillStyle = '#111111';
    ctx.font = '400 124px "AlexBrushCert", cursive';
    ctx.fillText('Certificate of Achievement', centerX, 468);

    // Presented to
    ctx.font = '400 80px "AlexBrushCert", cursive';
    ctx.fillText('This Certificate is Presented to', centerX, 562);

    // VARIABLE 1: Student Name (auto-fit width)
    let nameFontSize = 74;
    ctx.font = `700 ${nameFontSize}px "PoppinsCert", sans-serif`;
    while (ctx.measureText(studentName).width > 1220 && nameFontSize > 42) {
      nameFontSize -= 2;
      ctx.font = `700 ${nameFontSize}px "PoppinsCert", sans-serif`;
    }
    ctx.fillStyle = '#0D0D0D';
    ctx.fillText(studentName, centerX, 668);

    // VARIABLE 2: Course Name ("For Completing <courseName>")
    const courseSentence = /^for\s+completing\s+/i.test(courseName)
      ? courseName
      : `For Completing ${courseName}`;

    let courseFontSize = 62;
    ctx.font = `400 ${courseFontSize}px "AlexBrushCert", cursive`;
    let lines = wrapLines(ctx, courseSentence, 1260);
    while (lines.length > 2 && courseFontSize > 40) {
      courseFontSize -= 2;
      ctx.font = `400 ${courseFontSize}px "AlexBrushCert", cursive`;
      lines = wrapLines(ctx, courseSentence, 1260);
    }

    ctx.fillStyle = '#111111';
    if (lines.length === 1) {
      ctx.fillText(lines[0], centerX, 782);
    } else {
      ctx.fillText(lines[0], centerX, 762);
      ctx.fillText(lines.slice(1).join(' '), centerX, 836);
    }

    // VARIABLE 3: Issue Date (bottom left-center)
    ctx.textAlign = 'left';
    ctx.font = '700 33px "PoppinsCert", sans-serif';
    ctx.fillStyle = '#111111';
    ctx.fillText(`Issue Date: ${issueDate}`, 482, 992);

    // Tagline (bottom right-center)
    ctx.textAlign = 'center';
    ctx.font = '400 72px "AlexBrushCert", cursive';
    ctx.fillText('Learn & Grow with us', 1235, 992);

    ctx.restore();
  }

  global.CertificateRenderer = {
    CERT_WIDTH,
    CERT_HEIGHT,
    renderCertificate,
  };
})(window);
