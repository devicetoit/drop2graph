import React from "react";
import { Select } from "../UI/Select";
import { CanonicalHeaderGroup } from "../../types";
import { Card, CardContent } from "../UI/Card";
import { Axis3d, Copy, Check } from "lucide-react";
import { Button } from "../UI/Button";

interface AxisSelectorProps {
    canonicalHeaders: string[];
    canonicalHeaderGroups: Map<string, CanonicalHeaderGroup>;
    xAxisKey: string;
    setXAxisKey: (key: string) => void;
    yAxisKey: string;
    setYAxisKey: (key: string) => void;
    legendKey: string;
    setLegendKey: (key: string) => void;
    onCopyPivotCtx: () => void;
    copyStatus: string;
}

export const AxisSelector: React.FC<AxisSelectorProps> = ({
    canonicalHeaders,
    canonicalHeaderGroups,
    xAxisKey,
    setXAxisKey,
    yAxisKey,
    setYAxisKey,
    legendKey,
    setLegendKey,
    onCopyPivotCtx,
    copyStatus,
}) => {
    const getDisplay = (key: string) => canonicalHeaderGroups.get(key)?.display ?? key;

    return (
        <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-1 flex items-center gap-1">
                <Axis3d className="w-3 h-3" /> Axes
            </h3>

            <Card className="border-none shadow-sm bg-white">
                <CardContent className="p-3 space-y-3">
                    <div className="space-y-1">
                        <label className="text-xs font-medium text-slate-700">X Axis (Category/Time)</label>
                        <Select
                            value={xAxisKey}
                            onChange={(e) => setXAxisKey(e.target.value)}
                            className="h-8 text-xs font-medium"
                        >
                            {canonicalHeaders.map((h) => (
                                <option key={h} value={h}>{getDisplay(h)}</option>
                            ))}
                        </Select>
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-medium text-slate-700">Y Axis (Value)</label>
                        <Select
                            value={yAxisKey}
                            onChange={(e) => setYAxisKey(e.target.value)}
                            className="h-8 text-xs font-medium"
                        >
                            {canonicalHeaders.map((h) => (
                                <option key={h} value={h}>{getDisplay(h)}</option>
                            ))}
                        </Select>
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-medium text-slate-700">Legend (Series)</label>
                        <Select
                            value={legendKey}
                            onChange={(e) => setLegendKey(e.target.value)}
                            className="h-8 text-xs"
                        >
                            <option value="">None (Single Series)</option>
                            {canonicalHeaders.map((h) => (
                                <option key={h} value={h}>{getDisplay(h)}</option>
                            ))}
                        </Select>
                    </div>
                </CardContent>
            </Card>

            <Button
                variant="secondary"
                size="sm"
                onClick={onCopyPivotCtx}
                className="w-full text-xs gap-2"
            >
                {copyStatus ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                {copyStatus || "Copy Pivot Table"}
            </Button>
        </div>
    );
};
