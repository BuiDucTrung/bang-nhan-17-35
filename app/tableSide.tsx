"use client";

import { ReactNode, useSyncExternalStore } from "react";

/* Bàn spin tay phải: bánh xe và số 0 ở bên phải dealer.
   Bàn spin tay trái: layout lật gương, bánh xe và số 0 ở bên trái dealer.
   Ở cả hai loại, hàng 1-4-7…34 vẫn ở phía khách, hàng 3-6-9…36 sát dealer. */

export type Side = "right" | "left";
const KEY = "rnm_table_side";
const EVENT = "rnm-table-side";

function read(): Side {
  try {
    return localStorage.getItem(KEY) === "left" ? "left" : "right";
  } catch {
    return "right";
  }
}
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Loại bàn đang chọn, dùng chung cho mọi tab và nhớ cho lần mở sau */
export function useSide(): Side {
  return useSyncExternalStore(subscribe, read, () => "right");
}

export function setSide(s: Side) {
  try {
    localStorage.setItem(KEY, s);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

/** Lật gương phần layout vẽ bên trong khi là bàn tay trái; chữ được lật lại nên vẫn đọc xuôi */
export function Mirror({ width, children }: { width: number; children: ReactNode }) {
  const left = useSide() === "left";
  return (
    <g transform={left ? `matrix(-1 0 0 1 ${width} 0)` : undefined} className={left ? "lo-mirror" : undefined}>
      {children}
    </g>
  );
}

/** Dòng chú thích dưới layout: phía dealer và vị trí bánh xe */
export function LayoutFooter() {
  const left = useSide() === "left";
  return (
    <div className="layout-side bottom">
      {left ? (
        <>
          <span>← Bánh xe ở bên trái</span>
          <span>Phía dealer</span>
        </>
      ) : (
        <>
          <span>Phía dealer</span>
          <span>Bánh xe ở bên phải →</span>
        </>
      )}
    </div>
  );
}

/** Nút chọn loại bàn */
export function SidePicker() {
  const side = useSide();
  return (
    <div className="seg side-pick" role="group" aria-label="Loại bàn">
      <button aria-pressed={side === "left"} onClick={() => setSide("left")} title="Bàn spin tay trái: bánh xe bên trái dealer">
        Tay trái
      </button>
      <button aria-pressed={side === "right"} onClick={() => setSide("right")} title="Bàn spin tay phải: bánh xe bên phải dealer">
        Tay phải
      </button>
    </div>
  );
}
