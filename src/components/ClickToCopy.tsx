import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface ClickToCopyProps {
  text: string;
  className?: string;
  label?: string;
  showIcon?: boolean;
}

export default function ClickToCopy({ text, className = "", label = "", showIcon = false }: ClickToCopyProps) {
  const [copied, setCopied] = useState(false);

  const displayHash = (str: string) => {
    if (!str) return "";
    if (str.length <= 12) return str;
    return `${str.substring(0, 5)}...${str.substring(str.length - 4)}`;
  }

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div 
      onClick={handleCopy}
      className={`cursor-pointer transition-all active:scale-95 flex items-center gap-1 group truncate max-w-[140px] ${className}`}
      title={copied ? "Copied!" : `Click to copy: ${text}`}
    >
      <span className="truncate">{label}{displayHash(text)}</span>
      {showIcon && (
        <div className="shrink-0">
          {copied ? (
            <Check size={10} className="text-emerald-500" />
          ) : (
            <Copy size={10} className="text-slate-400 group-hover:text-indigo-500 opacity-0 group-hover:opacity-100 transition-all" />
          )}
        </div>
      )}
      {copied && !showIcon && (
        <span className="text-[8px] font-black uppercase text-emerald-500 ml-1 animate-in fade-in zoom-in duration-200">Copied</span>
      )}
    </div>
  );
}
