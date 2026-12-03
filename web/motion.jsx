import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

function Icon({ html }) {
  return <span className="inline-icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
}

function LibraryNavigation({ entries, active }) {
  const track = useRef(null);
  const indicator = useRef(null);

  useLayoutEffect(() => {
    const update = () => {
      const button = track.current?.querySelector('[aria-current="page"]');
      if (!indicator.current) return;
      indicator.current.hidden = !button;
      if (button) {
        indicator.current.style.width = button.offsetWidth + "px";
        indicator.current.style.transform = `translateX(${button.offsetLeft}px)`;
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(track.current);
    return () => observer.disconnect();
  }, [active, entries]);

  return (
    <div className="nav-track" ref={track}>
      <span className="nav-indicator" ref={indicator} aria-hidden="true" hidden />
      {entries.map(({ id, label, symbol, count }) => (
        <button key={id} className="nav-button" data-view={id} aria-current={active === id ? "page" : undefined}>
          <Icon html={symbol} />
          <span className="nav-label">{label}</span>
          <span className="nav-count">{count}</span>
        </button>
      ))}
    </div>
  );
}

export function createLibraryNavigation(element) {
  const root = createRoot(element);
  return props => root.render(<LibraryNavigation {...props} />);
}

function CoverLabels({ card }) {
  const kinds = card.mediaKinds.map(kind => ({
    label: kind, key: "kind:" + kind, attrs: { "data-kind": kind }
  }));
  const tags = card.tags.map(tag => ({
    label: "#" + tag, key: "tag:" + tag, attrs: { "data-tag": tag, "aria-pressed": card.activeTag === tag }
  }));
  const folder = card.folder ? [{ label: card.folder, key: "folder", attrs: { "data-view": card.folderId } }] : [];
  const labels = [...folder, ...kinds.slice(0, 1), ...tags, ...kinds.slice(1)];
  if (!labels.length) return card.image ? <div className="cover-labels"><span className="cover-chip">图片</span></div> : null;
  const chip = ({ key, label, attrs }) => (
    <button className="cover-chip" key={key} type="button" title={label} {...attrs}>{label}</button>
  );
  return (
    <div className="cover-labels">
      {labels.slice(0, 2).map(chip)}
      {labels.length > 2 && (
        <details className="cover-label-more">
          <summary className="cover-chip" aria-label={"查看其余 " + (labels.length - 2) + " 个标签"}>
            +{labels.length - 2}
          </summary>
          <div className="cover-label-panel">{labels.slice(2).map(chip)}</div>
        </details>
      )}
    </div>
  );
}

function EmptyIllustration() {
  return (
    <div className="empty-art" aria-hidden="true">
      <svg viewBox="0 0 220 156" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="glassCard" x1="64" y1="18" x2="156" y2="132" gradientUnits="userSpaceOnUse">
            <stop stopColor="#ffffff" stopOpacity="0.18" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0.04" />
          </linearGradient>
          <radialGradient id="orbGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(110 64) rotate(90) scale(52)">
            <stop stopColor="#38d2d2" stopOpacity="0.34" />
            <stop offset="0.6" stopColor="#d97b3b" stopOpacity="0.18" />
            <stop offset="1" stopColor="#0a0f14" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="110" cy="76" r="64" fill="url(#orbGlow)" />
        <rect x="24" y="34" width="62" height="82" rx="18" transform="rotate(-9 24 34)" fill="#ffffff" fillOpacity="0.05" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1.2" />
        <rect x="134" y="30" width="62" height="82" rx="18" transform="rotate(9 134 30)" fill="#ffffff" fillOpacity="0.05" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1.2" />
        <rect x="64" y="16" width="92" height="120" rx="24" fill="url(#glassCard)" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1.4" />
        <rect x="76" y="28" width="68" height="62" rx="15" fill="#091118" fillOpacity="0.55" />
        <circle cx="110" cy="59" r="16" fill="#ffffff" fillOpacity="0.96" />
        <path d="M106 52.5L117 59L106 65.5V52.5Z" fill="#0b0f14" />
        <rect x="76" y="102" width="46" height="7" rx="3.5" fill="#ffffff" fillOpacity="0.88" />
        <rect x="76" y="115" width="30" height="5" rx="2.5" fill="#ffffff" fillOpacity="0.42" />
      </svg>
    </div>
  );
}

function MotionTile({ card, index, symbols }) {
  const tile = useRef(null);
  const timer = useRef(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewing, setPreviewing] = useState(false);

  useEffect(() => {
    const element = tile.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !element?.animate) return;
    const entrance = element.animate(
      [
        { opacity: 0.08, transform: "translateY(18px) scale(.975)" },
        { opacity: 1, transform: "translateY(0) scale(1)" }
      ],
      { duration: 480, delay: Math.min(index, 11) * 32, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" }
    );
    return () => entrance.cancel();
  }, [index]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const startPreview = event => {
    if (event.pointerType !== "mouse" || !card.previewUrl ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setPreviewUrl(card.previewUrl), 160);
  };
  const endPreview = () => {
    clearTimeout(timer.current);
    setPreviewing(false);
    setPreviewUrl("");
  };

  return (
    <article
      className={"video-card motion-tile" + (card.starred ? " is-starred" : "")}
      ref={tile}
      onPointerEnter={startPreview}
      onPointerLeave={endPreview}
    >
      <div className="cover-frame">
        <button
          className="video-cover"
          aria-label={"查看 " + card.title}
          data-action="detail"
          data-id={card.id}
          onClick={endPreview}
        >
          <span className="cover-layer" dangerouslySetInnerHTML={{ __html: card.cover }} />
          {previewUrl && (
            <video
              className={"tile-preview" + (previewing ? " is-playing" : "")}
              src={previewUrl}
              muted
              playsInline
              loop
              autoPlay
              preload="none"
              disablePictureInPicture
              aria-hidden="true"
              onPlaying={() => setPreviewing(true)}
              onError={endPreview}
            />
          )}
          <span className="tile-scrim" aria-hidden="true" />
          <span className="tile-edge" aria-hidden="true" />
        </button>

        <div className="tile-top-bar">
          <div className="tile-top-meta">
            <span className={"platform-badge video-badge " + card.platform}>
              <Icon html={symbols[card.platform]} />
              <span>{card.platformName}</span>
            </span>
            {card.date && (
              <time className="tile-date" dateTime={card.dateTime} title={card.dateLabel} aria-label={card.dateLabel + " " + card.date}>
                {card.date}
              </time>
            )}
          </div>

          <div className="tile-top-actions tile-twin-capsule">
            <button
              type="button"
              className="tile-orb-btn tile-star-btn"
              aria-pressed={card.starred}
              aria-label={card.starred ? "取消星标 " + card.title : "星标 " + card.title}
              title={card.starred ? "取消星标" : "星标"}
              data-action="star"
              data-id={card.id}
            >
              <Icon html={symbols.star} />
            </button>

            <details className="card-menu">
              <summary className="tile-orb-btn" aria-label={"管理 " + card.title} title="更多操作">
                <Icon html={symbols.menu} />
              </summary>
              <div className="card-menu-panel">
                <button aria-pressed={card.starred} data-action="star" data-id={card.id}>
                  <Icon html={symbols.star} />{card.starred ? "取消星标" : "星标"}
                </button>
                <button data-action="edit" data-id={card.id}>
                  <Icon html={symbols.edit} />编辑收藏
                </button>
                {card.url && (
                  <a href={card.url} target="_blank" rel="noopener noreferrer">
                    <Icon html={symbols.external} />打开原帖
                  </a>
                )}
                <button className="remove-card" data-action="remove" data-id={card.id}>
                  <Icon html={symbols.trash} />取消收藏
                </button>
              </div>
            </details>
          </div>
        </div>

        <div className="tile-overlay">
          <CoverLabels card={card} />

          <div className="tile-overlay-main">
            <div className="tile-overlay-copy">
              <h3>
                <button className="card-title" title={card.title} data-action="detail" data-id={card.id}>
                  {card.title}
                </button>
              </h3>
              <div className="card-meta">
                {card.authorKey ? (
                  <button className="author-link" data-author-page={card.authorKey}>
                    <span className={"author-monogram " + card.platform} aria-hidden="true">
                      {card.author.replace(/^@/, "").slice(0, 1).toUpperCase()}
                      {card.avatar && <img data-author-avatar src={card.avatar} alt="" loading="lazy" decoding="async" />}
                    </span>
                    <span className="author-name">{card.author}</span>
                  </button>
                ) : (
                  <span className="card-folder">{card.folder || "待整理"}</span>
                )}
              </div>
            </div>

            <button
              type="button"
              className={"card-open-orb" + (card.playable ? " is-play" : "")}
              aria-label={card.playable ? "播放 " + card.title : "查看 " + card.title}
              title={card.playable ? "站内播放" : "查看详情"}
              data-action="detail"
              data-id={card.id}
            >
              <Icon html={card.playable ? symbols.play : symbols.next} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function Gallery({ cards, compact, symbols, empty }) {
  if (empty) {
    return (
      <div className="empty">
        <EmptyIllustration />
        <h2>{empty.title}</h2>
        <p>{empty.message}</p>
        <button className="primary empty-cta" data-action={empty.action}>
          {empty.label}
        </button>
      </div>
    );
  }
  return (
    <div className={"gallery" + (compact ? " compact" : "")}>
      {cards.map((card, index) => (
        <MotionTile key={card.id} card={card} index={index} symbols={symbols} />
      ))}
    </div>
  );
}

export function createGallery(element) {
  const root = createRoot(element);
  return props => root.render(<Gallery {...props} />);
}
