import React from "react";
import { Button } from "../UI/Button";
import { Upload } from "lucide-react";

interface SidebarProps {
    width: number;
    isNarrow: boolean;
    fileInputRef: React.RefObject<HTMLInputElement | null>;
    onImportClick: () => void;
    onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
    children: React.ReactNode;
}

export const Sidebar: React.FC<SidebarProps> = ({
    width,
    isNarrow,
    fileInputRef,
    onImportClick,
    onFileSelect,
    children,
}) => {
    return (
        <div
            className="bg-slate-50 border-r border-slate-200 h-screen flex flex-col shadow-[4px_0_24px_-12px_rgba(0,0,0,0.1)] z-10"
            style={!isNarrow ? { width, flex: "0 0 auto" } : undefined}
        >
            <div className="p-4 bg-white border-b border-slate-100 flex flex-col gap-4">
                <div className="flex items-center gap-2">
                    <div className="h-8 w-8 bg-indigo-600 rounded-lg flex items-center justify-center">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5 text-white">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 3v18h18" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M18.7 8l-5.1 5.2-2.8-2.7L7 14.3" />
                        </svg>
                    </div>
                    <div>
                        <h1 className="font-bold text-slate-800 text-lg leading-tight">Drop2Graph</h1>
                        <p className="text-[10px] text-slate-500 font-medium">LOCAL DATA VISUALIZATION</p>
                    </div>
                </div>

                <Button
                    variant="primary"
                    className="w-full flex items-center justify-center gap-2 shadow-indigo-100"
                    onClick={onImportClick}
                >
                    <Upload className="w-4 h-4" />
                    Import CSV
                </Button>

                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    multiple
                    className="hidden"
                    onChange={onFileSelect}
                />

                <div className="flex items-center justify-center gap-1 text-slate-400 text-[10px]">
                    <span className="bg-slate-100 px-1.5 py-0.5 rounded">Security Note</span>
                    <span>Files never leave your browser</span>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-6 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
                {children}
            </div>
        </div>
    );
};
