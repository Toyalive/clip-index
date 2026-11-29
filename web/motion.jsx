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
  const labels = [...kinds.slice(0, 1), ...folder, ...tags, ...kinds.slice(1)];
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
        <rect x="24" y="34" width="62" height="78" rx="14" transform="rotate(-8 24 34)" fill="#16171d" stroke="#2f323d" strokeWidth="1.5" />
        <rect x="134" y="32" width="62" height="78" rx="14" transform="rotate(8 134 32)" fill="#16171d" stroke="#2f323d" strokeWidth="1.5" />
        <rect x="64" y="18" width="92" height="114" rx="20" fill="#111217" stroke="#edf638" strokeWidth="1.75" />
        <rect x="76" y="30" width="68" height="62" rx="12" fill="#1b1d25" />
        <circle cx="110" cy="61" r="16" fill="#edf638" />
        <path d="M106 54.5L117 61L106 67.5V54.5Z" fill="#09090b" />
        <rect x="76" y="102" width="44" height="7" rx="3.5" fill="#f4f5f7" fillOpacity="0.86" />
        <rect x="76" y="114" width="28" height="5" rx="2.5" fill="#8b90a0" fillOpacity="0.55" />
        <circle cx="42" cy="20" r="3" fill="#edf638" />
        <circle cx="188" cy="126" r="2.5" fill="#56f0c8" />
        <circle cx="32" cy="130" r="2" fill="#ff7aa2" />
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
        { opacity: 0.14, transform: "translateY(16px) scale(.985)" },
        { opacity: 1, transform: "translateY(0) scale(1)" }
      ],
      { duration: 440, delay: Math.min(index, 11) * 30, easing: "cubic-bezier(.2,.75,.2,1)", fill: "backwards" }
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
    <article className={"video-card motion-tile" + (card.starred ? " is-starred" : "")} ref={tile}>
      <div className="cover-frame">
        <button
          className="video-cover"
          aria-label={"查看 " + card.title}
          data-action="detail"
          data-id={card.id}
          onPointerEnter={startPreview}
          onPointerLeave={endPreview}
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
          <span className="tile-edge" aria-hidden="true" />
          <span className="tile-chips">
            <span className={"platform-badge video-badge " + card.platform}>
              <Icon html={symbols[card.platform]} />
              <span>{card.platformName}</span>
            </span>
          </span>
          {card.playable && (
            <span className="card-play" title="支持站内播放">
              <Icon html={symbols.play} />
            </span>
          )}
        </button>

        <button
          type="button"
          className="tile-star-btn"
          aria-pressed={card.starred}
          aria-label={card.starred ? "取消星标 " + card.title : "星标 " + card.title}
          title={card.starred ? "取消星标" : "星标"}
          data-action="star"
          data-id={card.id}
        >
          <Icon html={symbols.star} />
        </button>

        <CoverLabels card={card} />
      </div>

      <div className="tile-caption">
        <h3>
          <button className="card-title" title={card.title} data-action="detail" data-id={card.id}>
            {card.title}
          </button>
        </h3>
        {card.note && <p className="card-note" title={card.note}>{card.note}</p>}
        <div className="card-bottom">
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
            {card.date && (
              <time dateTime={card.dateTime} title={card.dateLabel} aria-label={card.dateLabel + " " + card.date}>
                {card.date}
              </time>
            )}
          </div>
          <details className="card-menu">
            <summary className="icon-button" aria-label={"管理 " + card.title} title="更多操作">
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
