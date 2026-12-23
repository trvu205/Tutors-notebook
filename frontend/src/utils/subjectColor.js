// Dùng cùng một màu nền trên lịch, nhãn môn và phiếu xuất ảnh/in.
export const DEFAULT_SUBJECT_COLOR = "#e2e8f0";

export function subjectColorStyle(value) {
  const backgroundColor = /^#[0-9a-f]{6}$/i.test(value || "") ? value : DEFAULT_SUBJECT_COLOR;
  const channels = backgroundColor.slice(1).match(/../g).map((hex) => {
    const channel = parseInt(hex, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  // Chọn đen/trắng theo độ tương phản, kể cả khi người dùng chọn màu rất tối.
  return { backgroundColor, color: luminance > 0.179 ? "#000000" : "#ffffff" };
}
