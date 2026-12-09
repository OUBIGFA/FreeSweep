import { Text, View, windowSize } from "nsh";
import { Command, Dialog } from "nsh/base";
import { palette } from "./ui";

export type AppCommand = { id: string; label: string; shortcut?: string; disabled?: boolean; run: () => void };

/** One discoverable action list for pointer and keyboard users, backed by the same handlers. */
export function Commands(p: { items: AppCommand[]; onClose: () => void }) {
  return (
    <Dialog accessibilityLabel="操作指令" animation="fade" onCancel={p.onClose}
      onOpenChange={({ open }) => { if (!open) p.onClose(); }}
      style={{ width: 480, marginLeft: (windowSize().width - 480) / 2, marginTop: 64, padding: 16, borderRadius: 12, backgroundColor: palette.canvas }}
      backdropStyle={{ backgroundColor: "rgba(0,0,0,0.16)" }}>
      <Command testID="commands" items={p.items} autoFocus placeholder="输入要执行的操作"
        accessibilityLabel="操作指令" searchBarStyle={{ padding: 12, backgroundColor: palette.inset, borderRadius: 8 }}
        searchStyle={{ fontSize: 14, color: palette.ink }} listStyle={{ maxHeight: 360, marginTop: 8 }}
        itemClass="px-3 py-3 rounded-lg focus:bg-gray-100 disabled:opacity-40"
        itemStyle={{ fontSize: 14, color: palette.ink }}
        renderItem={(item) => <View class="flex-row items-center justify-between gap-4">
          <Text style={{ fontSize: 14, color: palette.ink }}>{item.label}</Text>
          <Text style={{ fontSize: 12, color: palette.inkMuted }}>{item.shortcutLabel ?? ""}</Text>
        </View>}
        empty={<Text style={{ padding: 16, fontSize: 14, color: palette.inkSecondary }}>没有匹配的操作</Text>}
        footer={<Text style={{ padding: 12, fontSize: 12, color: palette.inkMuted }}>↑ ↓ 选择 · Enter 执行 · Esc 关闭</Text>}
        onCancel={p.onClose} onSelect={({ id }) => {
          const action = p.items.find(item => item.id === id);
          if (!action || action.disabled) return;
          p.onClose();
          action.run();
        }} />
    </Dialog>
  );
}
