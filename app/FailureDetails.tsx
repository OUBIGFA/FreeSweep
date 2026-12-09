import { List, Text, View, windowSize } from "nsh";
import { Dialog } from "nsh/base";
import type { Failure } from "./types";
import { ActionButton, displayPath, palette } from "./ui";

/** Keep every failure reachable without flooding a native alert or truncating the report. */
export function FailureDetails(p: { failures: Failure[]; onClose: () => void }) {
  return <Dialog accessibilityLabel="处理详情" animation="fade" onCancel={p.onClose}
    onOpenChange={({ open }) => { if (!open) p.onClose(); }}
    backdropStyle={{ backgroundColor: "rgba(0,0,0,0.16)" }}
    style={{ width: 640, marginLeft: (windowSize().width - 640) / 2, marginTop: 64,
      padding: 24, gap: 16, borderRadius: 12, backgroundColor: palette.canvas }}>
    <Text style={{ fontSize: 18, fontWeight: "600", color: palette.ink }}>{`处理详情 · ${p.failures.length} 项`}</Text>
    {p.failures.length ? <List testID="failure-list" each={p.failures} estimatedItemSize={80}
      style={{ height: Math.min(360, windowSize().height - 240) }}>
      {failure => <View selectable class="py-3 gap-2">
        <Text style={{ fontSize: 13, color: palette.ink }}>{displayPath(failure().path)}</Text>
        <Text style={{ fontSize: 13, color: palette.danger }}>{failure().reason}</Text>
      </View>}
    </List> : <Text style={{ fontSize: 14, color: palette.inkSecondary }}>没有失败或跳过的文件</Text>}
    <ActionButton label="关闭详情" onPress={p.onClose} />
  </Dialog>;
}
