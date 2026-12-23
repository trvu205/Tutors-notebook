// Nội dung chỉ dành cho giáo viên; đường dẫn phải khớp các route trong App.jsx.
export const teacherGuide = [
  {
    id: "quick-start", title: "Bắt đầu nhanh", description: "Chuẩn bị lớp học và xuất phiếu học phí đầu tiên.", href: "/teacher/students", linkLabel: "Mở danh sách học sinh",
    topics: [{ id: "first-student", title: "Bốn bước cho giáo viên mới", steps: [
      "Vào Học sinh → Thêm học sinh. Nhập tên, học phí mỗi buổi và chọn các môn em đang học.",
      "Nếu chưa có môn, bấm Thêm môn mới, nhập tên rồi Thêm và chọn. Lưu học sinh để gán các môn đã chọn.",
      "Vào Buổi học → Ghi buổi học. Chọn học sinh, môn, ngày, giờ và thời lượng; lưu buổi đã dạy hoặc lịch dạy sắp tới.",
      "Vào Học phí, chọn tháng và bấm Phiếu. Hoàn thiện thông tin giáo viên, ngân hàng trong Cài đặt phiếu học phí rồi tải PNG hoặc in/PDF.",
    ], tip: "Chỉ cần cấp tài khoản học sinh khi muốn em tự xem lịch, bài tập và kết quả." }],
  },
  {
    id: "dashboard", title: "Tổng quan", description: "Xem tình hình dạy học và mở nhanh các việc cần làm.", href: "/teacher/dashboard",
    topics: [{ id: "overview", title: "Đọc thông tin tổng quan", steps: [
      "Mở Tổng quan để xem các chỉ số và danh sách công việc đang hiển thị.",
      "Bấm học sinh, bài tập hoặc liên kết tương ứng để mở màn hình chi tiết.",
      "Dùng các nút thêm học sinh, ghi buổi học để bắt đầu thao tác nhanh.",
    ], tip: "Kiểm tra bài chờ chấm và lịch sắp tới trước mỗi buổi dạy." }],
  },
  {
    id: "students", title: "Học sinh", description: "Thêm học sinh, chọn môn, cấp tài khoản và tìm kiếm hồ sơ.", href: "/teacher/students",
    topics: [
      { id: "create", title: "Thêm hoặc sửa thông tin học sinh", steps: [
        "Bấm Thêm học sinh và nhập họ tên. Ngày sinh, số điện thoại, địa chỉ và học phí có thể bổ sung theo nhu cầu.",
        "Chọn một hoặc nhiều môn ngay trong form. Nếu cần, bấm Thêm môn mới để tạo môn tại chỗ.",
        "Bấm lưu. Dùng tìm kiếm và bộ lọc để tìm học sinh; bấm tên em để mở hồ sơ, hoặc nút sửa để cập nhật thông tin.",
      ], tip: "Học phí để trống sẽ được tính là 0 đồng cho đến khi bạn đặt giá mỗi buổi." },
      { id: "accounts", title: "Cấp tài khoản và cấp lại mật khẩu", steps: [
        "Tìm học sinh chưa có tài khoản trong danh sách và chọn thao tác cấp tài khoản.",
        "Sao chép tên đăng nhập và mật khẩu được cấp, gửi riêng cho đúng học sinh.",
        "Nếu học sinh quên mật khẩu, chọn cấp lại mật khẩu. Tên đăng nhập được giữ, mật khẩu cũ được thay bằng mật khẩu mới.",
      ], tip: "Nhắc học sinh đổi mật khẩu sau khi đăng nhập lần đầu." },
      { id: "remove", title: "Xóa học sinh", steps: [
        "Kiểm tra đúng tên học sinh rồi bấm nút xóa.",
        "Đọc nội dung xác nhận về dữ liệu liên quan trước khi đồng ý xóa.",
      ], tip: "Xóa học sinh ảnh hưởng đến lịch sử học và dữ liệu liên quan của em." },
    ],
  },
  {
    id: "student-profile", title: "Hồ sơ học sinh", description: "Một nơi xem thông tin, môn học, buổi học, bài tập, điểm, nhận xét và học phí của từng em.", href: "/teacher/students", linkLabel: "Chọn học sinh để mở hồ sơ",
    topics: [
      { id: "tabs", title: "Sử dụng các tab trong hồ sơ", steps: [
        "Mở Học sinh rồi bấm tên học sinh cần xem.",
        "Chọn Buổi học, Bài tập, Điểm số, Nhận xét hoặc Học phí để xem đúng nội dung của em.",
        "Dùng Sửa thông tin để cập nhật thông tin cá nhân, hoặc Sửa môn học để gán và quản lý môn.",
      ] },
      { id: "comments", title: "Gửi nhận xét hoặc lưu ghi chú riêng", steps: [
        "Mở tab Nhận xét, nhập nội dung đánh giá buổi học hoặc lời nhắn.",
        "Để gửi cho học sinh, giữ chế độ nhận xét công khai rồi bấm Gửi nhận xét.",
        "Để lưu cho riêng mình, bật Ghi chú riêng tư và bấm Lưu ghi chú.",
      ], tip: "Ghi chú riêng tư chỉ giáo viên xem được; học sinh xem được nhận xét công khai." },
    ],
  },
  {
    id: "subjects", title: "Môn học", description: "Thêm môn ngay lúc chọn và quản lý danh mục trong hồ sơ học sinh.", href: "/teacher/students", linkLabel: "Chọn học sinh để quản lý môn",
    topics: [
      { id: "inline", title: "Thêm môn trong form buổi học, bài tập hoặc điểm", steps: [
        "Chọn học sinh trước, sau đó mở ô Môn học.",
        "Chọn + Thêm môn mới… ở cuối danh sách. Nhập tên, ví dụ Lý 9, rồi nhấn Enter hoặc Thêm và chọn.",
        "Môn được chọn ngay và tự gán cho học sinh đang mở. Tiếp tục nhập các thông tin còn lại rồi lưu form.",
      ], tip: "Nếu môn đã tồn tại với cùng tên, hệ thống dùng lại môn đó. Môn mới được lưu ngay cả khi bạn hủy form buổi học/bài tập/điểm." },
      { id: "manage", title: "Gán, đổi tên hoặc xóa môn", steps: [
        "Mở hồ sơ học sinh → Sửa môn học. Đánh dấu các môn em đang học hoặc bấm Thêm môn mới.",
        "Bấm biểu tượng bút để đổi tên, hoặc thùng rác để xóa môn. Đổi tên/xóa áp dụng ngay cho toàn bộ danh mục của giáo viên.",
        "Bấm Lưu để lưu các lựa chọn môn cho học sinh. Xóa môn sẽ gỡ môn khỏi học sinh và các bản ghi đang liên kết; buổi học, bài tập và điểm vẫn được giữ.",
      ], tip: "Bỏ dấu chọn chỉ gỡ môn khỏi học sinh này. Xóa môn là thao tác áp dụng cho toàn bộ danh mục của bạn." },
    ],
  },
  {
    id: "sessions", title: "Buổi học", description: "Lịch tuần/tháng, ghi một hoặc nhiều buổi và sửa thời gian, ghi chú.", href: "/teacher/sessions",
    topics: [
      { id: "calendar", title: "Xem lịch và ghi nhanh một buổi", steps: [
        "Chọn Lịch để xem theo tuần hoặc tháng; dùng nút trước/sau và Hôm nay để di chuyển.",
        "Bấm khung giờ trống trong lịch tuần, hoặc bấm Ghi buổi học để mở form.",
        "Chọn học sinh, môn, ngày học, giờ bắt đầu, thời lượng và nội dung. Kiểm tra giờ kết thúc rồi lưu.",
      ], tip: "Có thể để trống giờ bắt đầu. Chế độ Danh sách giúp tìm buổi theo học sinh, môn hoặc ghi chú." },
      { id: "monthly", title: "Ghi nhiều buổi theo tháng", steps: [
        "Bấm Ghi buổi học rồi chuyển sang Nhiều buổi.",
        "Chọn tháng và bấm thứ trong tuần, ví dụ T3 và T5, để chọn các ngày tương ứng trong tháng. Bấm từng ngày để thêm hoặc bỏ ngày lẻ.",
        "Nhập học sinh, môn, giờ bắt đầu, thời lượng và ghi chú dùng chung; kiểm tra số buổi trên nút Lưu trước khi gửi.",
      ], tip: "Buổi tương lai chỉ được tính vào học phí khi đến ngày học. Buổi bị nghỉ thì xóa khỏi lịch để không tính tiền." },
      { id: "edit", title: "Sửa hoặc xóa buổi học", steps: [
        "Tìm buổi học trong Danh sách, trên lịch hoặc tab Buổi học của hồ sơ học sinh.",
        "Bấm Sửa, điều chỉnh ngày, giờ, thời lượng, môn hoặc nội dung rồi Lưu thay đổi.",
        "Nếu cần xóa, bấm thùng rác và đọc xác nhận. Đổi ngày sang tháng khác hoặc xóa buổi làm thay đổi học phí tháng chưa thu; khoản đã thu giữ nguyên.",
      ] },
    ],
  },
  {
    id: "assignments", title: "Bài tập", description: "Giao bài, đính kèm đề, xem bài nộp và chấm điểm.", href: "/teacher/assignments",
    topics: [
      { id: "create", title: "Giao bài tập kèm file", steps: [
        "Bấm Giao bài tập, chọn học sinh, nhập tiêu đề và hạn nộp trong tương lai.",
        "Chọn môn; thêm yêu cầu và file đề bài nếu có. Chấp nhận PDF, Word hoặc JPG/PNG, tối đa 5MB.",
        "Bấm Giao bài. Mở chi tiết bài tập để xem hoặc tải tài liệu và theo dõi các lần học sinh nộp bài.",
      ], tip: "Có thể giao bài từ tab Bài tập trong hồ sơ; học sinh khi đó đã được xác định sẵn." },
      { id: "detail", title: "Đính kèm bổ sung và sửa yêu cầu", steps: [
        "Bấm tên bài tập để mở chi tiết.",
        "Dùng Đính kèm tài liệu để thêm bài mẫu, đáp án hoặc tài liệu bổ sung; học sinh xem được các file này.",
        "Bấm Sửa bài tập để chỉnh tiêu đề, môn, mô tả hoặc hạn nộp rồi lưu.",
      ] },
      { id: "grade", title: "Chấm bài và sửa điểm", steps: [
        "Mở bài nộp của học sinh, bấm Xem hoặc Tải về để đọc bài làm.",
        "Bấm Chấm điểm, nhập điểm từ 0 đến 10 và nhận xét; có thể nhập điểm lẻ rồi Lưu điểm.",
        "Muốn đổi kết quả, bấm Sửa điểm, chỉnh điểm hoặc nhận xét rồi lưu lại.",
      ], tip: "Tài liệu do giáo viên đính kèm không phải bài làm cần chấm. Bộ lọc chờ chấm giúp tìm bài cần xử lý." },
    ],
  },
  {
    id: "scores", title: "Điểm số", description: "Theo dõi điểm bài tập, kiểm tra tại buổi học và kiểm tra ở trường.", href: "/teacher/scores",
    topics: [
      { id: "manual", title: "Nhập hoặc sửa điểm kiểm tra", steps: [
        "Mở Điểm số và tìm học sinh theo tên hoặc môn. Trên điện thoại, bấm vào tên học sinh để đổi sang em khác.",
        "Chọn môn rồi bấm Nhập điểm. Chọn loại bài, nhập tên bài, ngày kiểm tra, điểm và nhận xét nếu có.",
        "Bấm Lưu điểm. Dùng thao tác sửa/xóa tại bảng cho các điểm nhập tay.",
      ], tip: "Chấp nhận điểm từ 0 đến 10 với tối đa hai chữ số thập phân, ví dụ 7,5 hoặc 8,25." },
      { id: "read", title: "Đọc bảng điểm và xu hướng", steps: [
        "Dùng bộ lọc môn, thời gian và nguồn điểm để chọn dữ liệu cần xem.",
        "Xem riêng trung bình điểm gia sư và điểm ở trường. Bấm Xu hướng điểm để xem biểu đồ theo bộ lọc.",
        "Điểm từ bài tập lấy lần nộp mới nhất đã chấm. Muốn sửa điểm đó, mở lại màn hình chấm bài tập.",
      ], tip: "Bài chưa chấm không tính vào trung bình; điểm 0 thực tế vẫn được tính." },
    ],
  },
  {
    id: "tuition", title: "Học phí và xuất phiếu", description: "Chọn tháng, kiểm tra học phí, xác nhận thu và xuất phiếu gửi phụ huynh.", href: "/teacher/tuition",
    topics: [
      { id: "summary", title: "Kiểm tra và xác nhận học phí", steps: [
        "Chọn tháng/năm và tìm học sinh. Học phí được tính bằng số buổi đã dạy đến hôm nay nhân đơn giá mỗi buổi.",
        "Dùng bộ lọc Cần thu/Đã thu để theo dõi. Đối chiếu giao dịch rồi bấm Xác nhận thu khi đã nhận tiền. Số tiền được chốt lúc này; dạy thêm buổi sau đó thì bấm Thu thêm.",
        "Nếu xác nhận nhầm, dùng Hủy xác nhận; học phí sẽ tính lại theo giá hiện tại. Có thể xem học phí riêng trong tab Học phí của hồ sơ học sinh.",
      ], tip: "Xác nhận thu là trạng thái bạn ghi nhận; hệ thống không tự kiểm tra giao dịch ngân hàng." },
      { id: "slip", title: "Xuất phiếu học phí dạng ảnh hoặc PDF", steps: [
        "Bấm Phiếu tại dòng học sinh. Chọn Gọn hoặc Chi tiết; Chi tiết liệt kê từng buổi, ngày, giờ và nhận xét.",
        "Chỉnh tiêu đề, bật/tắt thông tin cần hiển thị, nhập nhận xét chung và câu kết. Cuộn khung xem trước để kiểm tra hết phiếu.",
        "Bấm Tải ảnh PNG, Sao chép ảnh hoặc In / PDF. Nếu thiếu số điện thoại hoặc thông tin nhận tiền, mở Cài đặt phiếu học phí để bổ sung.",
      ], tip: "Khi sao chép ảnh không được trình duyệt hỗ trợ, tải PNG rồi gửi file cho phụ huynh." },
    ],
  },
  {
    id: "settings", title: "Cài đặt phiếu học phí", description: "Tên hiển thị, số điện thoại, ngân hàng, QR nhận tiền và câu kết.", href: "/teacher/settings",
    topics: [
      { id: "profile", title: "Lưu thông tin in trên phiếu", steps: [
        "Mở menu tài khoản ở góc phải → Cài đặt phiếu học phí.",
        "Nhập tên hiển thị, số điện thoại, ngân hàng, số tài khoản, chủ tài khoản và câu kết mặc định.",
        "Bấm Lưu, sau đó mở lại một phiếu để kiểm tra thông tin.",
      ] },
      { id: "qr", title: "Tải hoặc cắt lại mã QR chuyển khoản", steps: [
        "Mở ứng dụng ngân hàng, lưu ảnh mã QR nhận tiền của bạn.",
        "Bấm Tải ảnh QR hoặc Thay ảnh, chọn PNG/JPG và cắt vùng mã QR trước khi lưu.",
        "Dùng Cắt lại để chỉnh vùng mã, hoặc Gỡ ảnh để bỏ QR khỏi phiếu.",
      ], tip: "QR đang dùng là ảnh nhận tiền tĩnh, không gắn số tiền; phụ huynh cần nhập và đối chiếu số tiền trên phiếu." },
    ],
  },
  {
    id: "account", title: "Tài khoản và mật khẩu", description: "Xem thông tin đăng nhập, đổi mật khẩu và đăng xuất.", href: "/teacher/account",
    topics: [{ id: "password", title: "Đổi mật khẩu giáo viên", steps: [
      "Mở menu tài khoản ở góc phải → Tài khoản & mật khẩu.",
      "Nhập mật khẩu hiện tại, mật khẩu mới và nhập lại mật khẩu mới cho khớp.",
      "Lưu thay đổi. Dùng Đăng xuất trong menu tài khoản khi kết thúc phiên làm việc.",
    ], tip: "Đổi mật khẩu tại đây áp dụng cho tài khoản giáo viên của bạn; mật khẩu học sinh được cấp lại từ danh sách học sinh." }],
  },
  {
    id: "notifications", title: "Thông báo", description: "Mở nhanh bài nộp và các cập nhật từ chuông ở đầu trang.",
    topics: [{ id: "read", title: "Xem và đánh dấu thông báo", steps: [
      "Bấm biểu tượng chuông ở góc phải đầu trang; số trên chuông là số thông báo chưa đọc.",
      "Bấm một thông báo để mở nội dung liên quan như bài học sinh vừa nộp.",
      "Dùng Đánh dấu tất cả đã đọc khi đã xem xong danh sách.",
    ] }],
  },
];

const normalize = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLocaleLowerCase("vi").trim();
export function searchTeacherGuide(query) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return teacherGuide;
  return teacherGuide.map((section) => ({ ...section, topics: section.topics.filter((topic) => {
    const text = normalize([section.title, section.description, topic.title, ...topic.steps, topic.tip || ""].join(" "));
    return terms.every((term) => text.includes(term));
  }) })).filter((section) => section.topics.length);
}
