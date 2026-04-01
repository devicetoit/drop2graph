import React from "react";
import { Input } from "../UI/Input";
import { Card } from "../UI/Card";
import { FileText } from "lucide-react";

interface FileListProps {
    fileNames: string[];
    fileLabels: string[];
    onUpdateLabel: (index: number, value: string) => void;
}

export const FileList: React.FC<FileListProps> = ({
    fileNames,
    fileLabels,
    onUpdateLabel,
}) => {
    if (fileNames.length === 0) return null;

    return (
        <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-1">
                Files
            </h3>
            <Card className="border-none shadow-sm bg-white overflow-hidden">
                <ul className="divide-y divide-slate-100">
                    {fileNames.map((fileName, index) => (
                        <li key={index} className="p-3 hover:bg-slate-50 transition-colors">
                            <div className="flex flex-col gap-2">
                                <div className="flex items-center gap-2 text-xs text-slate-500 truncate" title={fileName}>
                                    <FileText className="w-3 h-3" />
                                    <span className="truncate">{fileName}</span>
                                </div>
                                <Input
                                    value={fileLabels[index]}
                                    onChange={(e) => onUpdateLabel(index, e.target.value)}
                                    className="h-7 text-xs"
                                    placeholder="Label..."
                                />
                            </div>
                        </li>
                    ))}
                </ul>
            </Card>
            <div className="text-[10px] text-slate-400 px-1 text-center">
                Labels are used in the chart legend
            </div>
        </div>
    );
};
