"use client";

import React from "react";
import { Check } from "lucide-react";

interface ToastNoticeProps {
  message: string;
}

export function ToastNotice({ message }: ToastNoticeProps) {
  return (
    <div className="apna-toast" role="status" aria-live="polite">
      <span className="apna-toast-icon" aria-hidden="true">
        <Check size={14} strokeWidth={3} />
      </span>
      <span>{message}</span>
    </div>
  );
}

interface ProcessingWaveProps {
  label: string;
}

export function ProcessingWave({ label }: ProcessingWaveProps) {
  return (
    <div className="apna-processing" role="status" aria-live="polite">
      <div className="apna-processing-bars" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <span>{label}</span>
    </div>
  );
}
