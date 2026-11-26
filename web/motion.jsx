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
  }, [active]);

  return <div className="nav-track" ref={track}>
    <span className="nav-indicator" ref={indicator} aria-hidden="true" hidden />
    {entries.map(({ id, label, symbol, count }) => (
      <button key={id} className="nav-button" data-view={id} aria-current={active === id ? "page" : undefined}>
        <Icon html={symbol} /><span>{label}</span><span className="nav-count">{count}</span>
      </button>
    ))}
  </div>;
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
  const chip = ({ key, label, attrs }) => <button className="cover-chip" key={key} type="button" title={label} {...attrs}>{label}</button>;
  return <div className="cover-labels">
    {labels.slice(0, 2).map(chip)}
    {labels.length > 2 && <details className="cover-label-more">
      <summary className="cover-chip" aria-label={"查看其余 " + (labels.length - 2) + " 个标签"}>+{labels.length - 2}</summary>
      <div className="cover-label-panel">{labels.slice(2).map(chip)}</div>
    </details>}
  </div>;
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
      [{ opacity: .18, transform: "translateY(18px) scale(.985)" }, { opacity: 1, transform: "translateY(0) scale(1)" }],
      { duration: 470, delay: Math.min(index, 11) * 34, easing: "cubic-bezier(.2,.75,.2,1)", fill: "backwards" }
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
    <article className="video-card motion-tile" ref={tile}>
      <div className="cover-frame"><button className="video-cover" aria-label={"查看 " + card.title} data-action="detail" data-id={card.id}
        onPointerEnter={startPreview} onPointerLeave={endPreview} onClick={endPreview}>
        <span className="cover-layer" dangerouslySetInnerHTML={{ __html: card.cover }} />
        {previewUrl && <video className={"tile-preview" + (previewing ? " is-playing" : "")}
          src={previewUrl} muted playsInline loop autoPlay preload="none" disablePictureInPicture
          aria-hidden="true" onPlaying={() => setPreviewing(true)} onError={endPreview} />}
        <span className="tile-edge" aria-hidden="true" />
        <span className="tile-chips">
          <span className={"platform-badge video-badge " + card.platform}>
            <Icon html={symbols[card.platform]} />{card.platformName}
          </span>
        </span>
        {card.playable && <span className="card-play" title="可播放"><Icon html={symbols.play} /></span>}
      </button><CoverLabels card={card} /></div>
      <div className="tile-caption">
        <div className="card-meta">
          {card.authorKey ? <button className="author-link" data-author-page={card.authorKey}>
            <span className={"author-monogram " + card.platform} aria-hidden="true">
              {card.author.replace(/^@/, "").slice(0, 1).toUpperCase()}
              {card.avatar && <img data-author-avatar src={card.avatar} alt="" loading="lazy" decoding="async" />}
            </span>
            <span className="author-name">{card.author}</span>
          </button> : !card.folder && <span className="card-folder">待整理</span>}
          {card.date && <time dateTime={card.dateTime} title={card.dateLabel}
            aria-label={card.dateLabel + " " + card.date}>{card.date}</time>}
        </div>
        <h3><button className="card-title" title={card.title} data-action="detail" data-id={card.id}>{card.title}</button></h3>
        <div className="card-bottom">
          <details className="card-menu">
            <summary className="icon-button" aria-label={"管理 " + card.title} title="更多操作"><Icon html={symbols.menu} /></summary>
            <div className="card-menu-panel">
              <button aria-pressed={card.starred} data-action="star" data-id={card.id}><Icon html={symbols.star} />{card.starred ? "取消星标" : "星标"}</button>
              <button data-action="edit" data-id={card.id}><Icon html={symbols.edit} />编辑收藏</button>
              {card.url && <a href={card.url} target="_blank" rel="noopener noreferrer"><Icon html={symbols.external} />打开原帖</a>}
              <button className="remove-card" data-action="remove" data-id={card.id}><Icon html={symbols.trash} />取消收藏</button>
            </div>
          </details>
        </div>
      </div>
    </article>
  );
}

function Gallery({ cards, compact, symbols, empty }) {
  if (empty) {
    return <div className="empty"><h2>{empty.title}</h2><p>{empty.message}</p>
      <button className="secondary" data-action={empty.action}>{empty.label}</button></div>;
  }
  return <div className={"gallery" + (compact ? " compact" : "")}>
    {cards.map((card, index) => <MotionTile key={card.id} card={card} index={index} symbols={symbols} />)}
  </div>;
}

export function createGallery(element) {
  const root = createRoot(element);
  return props => root.render(<Gallery {...props} />);
}
