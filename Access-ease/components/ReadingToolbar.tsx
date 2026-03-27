"use client";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Type,
  TextCursor,
  Settings2,
  Minus,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ReadingToolbarProps {
  bionicReading: boolean;
  onToggleBionic: () => void;
  rulerEnabled: boolean;
  onToggleRuler: () => void;
  highlightStep?: number;
  rulerWidth: number;
  onRulerWidthChange: (width: number) => void;
  rulerColor: string;
  onRulerColorChange: (color: string) => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  lineHeight: number;
  onLineHeightChange: (height: number) => void;
}

const RULER_COLORS = [
  { value: "hsl(145, 63%, 42%)", label: "Green" },
  { value: "hsl(200, 80%, 50%)", label: "Blue" },
  { value: "hsl(45, 90%, 55%)", label: "Yellow" },
  { value: "hsl(340, 65%, 55%)", label: "Pink" },
];

export default function ReadingToolbar({
  bionicReading,
  onToggleBionic,
  rulerEnabled,
  onToggleRuler,
  rulerWidth,
  onRulerWidthChange,
  rulerColor,
  onRulerColorChange,
  fontSize,
  onFontSizeChange,
  lineHeight,
  onLineHeightChange,
  highlightStep = 0,
}: ReadingToolbarProps) {
  return (
    <div data-onboarding="reading-toolbar" className="bg-card/95 backdrop-blur-sm border border-border rounded-xl p-2 shadow-sm flex items-center gap-1 flex-wrap">
      {/* Bionic Reading Toggle */}
      <Button
        variant={bionicReading ? "default" : "ghost"}
        size="sm"
        onClick={onToggleBionic}
        className={cn(
          "gap-1.5 text-xs",
          bionicReading && "bg-teal-600 hover:bg-teal-700 text-white",
          highlightStep === 3 && !bionicReading && "onboarding-highlight"
        )}
      >
        <Type className="w-3.5 h-3.5" />
        Bionic
      </Button>

      {/* Reading Ruler Toggle */}
      <Button
        variant={rulerEnabled ? "default" : "ghost"}
        size="sm"
        onClick={onToggleRuler}
        className={cn(
          "gap-1.5 text-xs",
          rulerEnabled && "bg-teal-600 hover:bg-teal-700 text-white",
          highlightStep === 3 && !rulerEnabled && "onboarding-highlight"
        )}
      >
        <TextCursor className="w-3.5 h-3.5" />
        Ruler
      </Button>

      {/* Settings Popover */}
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs">
            <Settings2 className="w-3.5 h-3.5" />
            Settings
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72" align="start">
          <div className="space-y-4">
            <h4 className="font-medium text-sm">Reading Settings</h4>

            {/* Font Size */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">
                  Font Size
                </Label>
                <span className="text-xs font-medium">{fontSize}px</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => onFontSizeChange(Math.max(12, fontSize - 1))}
                >
                  <Minus className="h-3 w-3" />
                </Button>
                <Slider
                  value={[fontSize]}
                  onValueChange={([v]) => onFontSizeChange(v)}
                  min={12}
                  max={24}
                  step={1}
                  className="flex-1"
                />
                <Button
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => onFontSizeChange(Math.min(24, fontSize + 1))}
                >
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
            </div>

            {/* Line Height */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">
                  Line Height
                </Label>
                <span className="text-xs font-medium">{lineHeight.toFixed(1)}</span>
              </div>
              <Slider
                value={[lineHeight]}
                onValueChange={([v]) => onLineHeightChange(v)}
                min={1.2}
                max={2.5}
                step={0.1}
              />
            </div>

            {/* Ruler Settings (when enabled) */}
            {rulerEnabled && (
              <>
                <div className="border-t border-border pt-4">
                  <h5 className="text-xs font-medium mb-3 text-muted-foreground">
                    Ruler Settings
                  </h5>

                  {/* Ruler Width */}
                  <div className="space-y-2 mb-4">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs text-muted-foreground">
                        Ruler Width
                      </Label>
                      <span className="text-xs font-medium">{rulerWidth}%</span>
                    </div>
                    <Slider
                      value={[rulerWidth]}
                      onValueChange={([v]) => onRulerWidthChange(v)}
                      min={30}
                      max={100}
                      step={5}
                    />
                  </div>

                  {/* Ruler Color */}
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">
                      Ruler Color
                    </Label>
                    <div className="flex gap-2">
                      {RULER_COLORS.map((color) => (
                        <button
                          key={color.value}
                          onClick={() => onRulerColorChange(color.value)}
                          className={cn(
                            "w-7 h-7 rounded-full border-2 transition-all",
                            rulerColor === color.value
                              ? "border-foreground scale-110"
                              : "border-transparent hover:scale-105"
                          )}
                          style={{ backgroundColor: color.value }}
                          title={color.label}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Bionic Reading Info */}
            <div className="flex items-center justify-between pt-2 border-t border-border">
              <div>
                <Label className="text-xs">Bionic Reading</Label>
                <p className="text-[10px] text-muted-foreground">
                  Bold first letters for faster reading
                </p>
              </div>
              <Switch
                checked={bionicReading}
                onCheckedChange={onToggleBionic}
              />
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
