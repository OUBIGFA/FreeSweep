import { List, Text, View, windowSize } from "nsh";
import { Dialog } from "nsh/base";
import type { Failure } from "./types";
import { ActionButton, displayPath, metrics, palette } from "./ui";

/** Keep every failure reachable without flooding a native alert or truncating the report. */
export function FailureDetails(p: { failures: Failure[]; onClose: () => void }) {
  const dialogWidth = () => Math.min(620, windowSize().width - 48);
  return <Dialog accessibilityLabel="处理详情" animation="fade" onCancel={p.onClose}
    onOpenChange={({ open }) => { if (!open) p.onClose(); }}
    backdropStyle={{ backgroundColor: "rgba(17,19,24,0.18)" }}
    style={{
      width: dialogWidth(),
      marginLeft: (windowSize().width - dialogWidth()) / 2,
      marginTop: 56,
      padding: 20,
      gap: 14,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.canvas,
    }}>
    <Text style={{ fontSize: 16, fontWeight: "600", color: palette.ink, fontVariant: ["tabular-nums"] }}>{`处理详情 · ${p.failures.length} 项`}</Text>
    {p.failures.length ? <List testID="failure-list" each={p.failures} estimatedItemSize={68}
      style={{ height: Math.min(340, windowSize().height - 240), borderRadius: metrics.radiusControl, borderWidth: 1, borderColor: palette.borderSubtle }}>
      {failure => <View selectable class="px-3.5 py-2.5 gap-1" style={{ borderBottomWidth: 1, borderBottomColor: palette.borderSubtle }}>
        <Text style={{ fontSize: 12.5, color: palette.ink }}>{displayPath(failure().path)}</Text>
        <Text style={{ fontSize: 12, color: palette.dangerText }}>{failure().reason}</Text>
      </View>}
    </List> : <Text style={{ fontSize: 13, color: palette.inkSecondary }}>没有失败或跳过的文件</Text>}
    <View class="flex-row justify-end">
      <ActionButton label="关闭详情" onPress={p.onClose} />
    </View>
  </Dialog>;
}
