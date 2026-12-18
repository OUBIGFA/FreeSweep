import { Text, View, windowSize } from "nsh";
import { Command, Dialog } from "nsh/base";
import { metrics, palette } from "./ui";

export type AppCommand = { id: string; label: string; shortcut?: string; disabled?: boolean; run: () => void };

/** One discoverable action list for pointer and keyboard users, backed by the same handlers. */
export function Commands(p: { items: AppCommand[]; onClose: () => void }) {
  const dialogWidth = () => Math.min(460, windowSize().width - 48);
  const listHeight = () => Math.min(340, Math.max(180, windowSize().height - 230));
  return (
    <Dialog accessibilityLabel="操作指令" animation="fade" onCancel={p.onClose}
      onOpenChange={({ open }) => { if (!open) p.onClose(); }}
      style={{
        width: dialogWidth(),
        marginLeft: (windowSize().width - dialogWidth()) / 2,
        marginTop: 56,
        padding: 12,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: palette.border,
        backgroundColor: palette.canvas,
      }}
      backdropStyle={{ backgroundColor: "rgba(17,19,24,0.18)" }}>
      <Command testID="commands" items={p.items} autoFocus placeholder="输入要执行的操作"
        accessibilityLabel="操作指令"
        searchBarStyle={{
          paddingHorizontal: 10,
          paddingVertical: 8,
          backgroundColor: palette.subtle,
          borderWidth: 1,
          borderColor: palette.border,
          borderRadius: metrics.radiusControl,
        }}
        searchStyle={{ fontSize: 13, color: palette.ink }}
        listStyle={{ maxHeight: listHeight(), marginTop: 8, marginBottom: 4 }}
        itemClass="px-2.5 py-2 rounded-md focus:bg-gray-100 disabled:opacity-40"
        itemStyle={{ fontSize: 13, color: palette.ink }}
        renderItem={(item) => <View class="flex-row items-center justify-between gap-4">
          <Text style={{ fontSize: 13, color: palette.ink }}>{item.label}</Text>
          {item.shortcutLabel ? (
            <View
              class="px-1.5 py-0.5"
              style={{
                backgroundColor: palette.subtle,
                borderWidth: 1,
                borderColor: palette.border,
                borderRadius: 4,
              }}
            >
              <Text style={{ fontSize: 11, color: palette.inkMuted, fontVariant: ["tabular-nums"] }}>
                {item.shortcutLabel}
              </Text>
            </View>
          ) : null}
        </View>}
        empty={<Text style={{ padding: 14, fontSize: 13, color: palette.inkSecondary }}>没有匹配的操作</Text>}
        footer={<View style={{ borderTopWidth: 1, borderTopColor: palette.borderSubtle, paddingTop: 8, paddingHorizontal: 8, marginTop: 4 }}>
          <Text style={{ fontSize: 11.5, color: palette.inkMuted }}>↑ ↓ 选择 · Enter 执行 · Esc 关闭</Text>
        </View>}
        onCancel={p.onClose} onSelect={({ id }) => {
          const action = p.items.find(item => item.id === id);
          if (!action || action.disabled) return;
          p.onClose();
          action.run();
        }} />
    </Dialog>
  );
}
