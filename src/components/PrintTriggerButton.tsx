"use client";

import { Printer } from "@phosphor-icons/react";

export default function PrintTriggerButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="pressable btn-zebra inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-display text-sm font-semibold cursor-pointer"
    >
      <Printer size={16} />
      สั่งพิมพ์ A4
    </button>
  );
}
