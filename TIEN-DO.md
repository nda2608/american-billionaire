# Cờ Mỹ Đế — Tiến độ (lưu ngày 18/12/2026)

## Mở lại bản xem trước
```
npm run dev
```
Mở `http://localhost:5179/my-de.html` (thêm `?theme=day` để vào thẳng ban ngày).

## Đã xong (bản xem trước hình ảnh, chưa có luật chơi)
- Bàn cờ 40 ô truyền thống, địa danh nước Mỹ, chữ đọc theo một hướng, 2–8 người chơi (giao diện demo).
- Chế độ Ngày / Đêm. Ban ngày phối màu theo game tham khảo: nền ngoài tối, màu đậm, rõ.
- Công trình là mô hình 3D thật (Sketchfab, CC-BY): Empire State, Chrysler, One WTC, Tượng Nữ Thần,
  Golden Gate, Space Needle, Capitol, Luxor, Núi Rushmore (bản quét thật, đã cắt viền thừa).
- Biển "Welcome to Fabulous Las Vegas" dựng lại theo bản thiết kế 1959, có bóng đèn chạy.
- Cây thật (cây lá rộng, cọ, thông), nhà ngoại ô Mỹ, 8 tòa nhà New York thật (vẽ gộp InstancedMesh).
- 10 kiểu xe Mỹ thật chạy quanh vòng xuyến (taxi, NYPD, Tesla, Camaro, Escalade, Mustang 1965, Cybertruck, F-150, Jeep, xe buýt trường học) và 3 du thuyền (19/12). Đèn xe khối cũ chỉ hiện ban đêm.
- Chữ ô cờ to hơn; nạp sẵn bộ dấu tiếng Việt của font Oswald trước khi vẽ (preview.js).
- Nước thật (three.js Water): phản chiếu, gợn sóng, vệt nắng, bọt ven bờ.
- Bảng "Nguồn mô hình 3D" (ghi công tác giả theo CC-BY) tự lấy từ `MODELS` trong `src/my-de/models.js`.

## Các file chính
- `my-de.html`, `src/my-de/preview.js` — cảnh, ánh sáng, Ngày/Đêm (`THEME`, `FACT`), camera.
- `src/my-de/board.js`, `tiletex.js` — bàn cờ và chữ trên ô.
- `src/my-de/city.js` — bố cục thành phố, nước, xe, thuyền, pháo hoa.
- `src/my-de/real.js` — thay công trình bằng mô hình thật, biển Las Vegas, trồng cây/nhà hàng loạt.
- `src/my-de/models.js` — danh sách mô hình + tác giả + bảng ghi công.
- `public/models/*.glb` — 36 mô hình đã nén (meshopt + texture WebP; xe/thuyền ≤512px và gộp mesh `--join true --flatten true`), ~17 MB.
- `models-src/*.glb` — bản gốc chưa nén (~67 MB), không đưa lên mạng. Nén lại: xem Ghi chú kỹ thuật.
- `src/my-de/landmarks.js` — công trình tự dựng cũ (dùng làm dự phòng / bệ tượng).

## Ghi chú kỹ thuật
- `pine.glb`, `nyc1.glb` đã được đổi vật liệu SpecularGlossiness → MetallicRoughness (three.js không đọc kiểu cũ).
- Nén (19/12/2026): `npx gltf-transform optimize models-src/X.glb public/models/X.glb --compress meshopt --texture-compress webp --texture-size 1024 --simplify false --join false --flatten false --instance false --palette false`. Trình tải đã bật `MeshoptDecoder` trong `models.js`.
- Rushmore dùng vật liệu unlit (không chỉnh sáng theo Ngày/Đêm).

- Tối ưu FPS (19/12): phản chiếu nước 512px & cập nhật cách 1 khung; bóng đổ cập nhật cách 1 khung; cây/nhà/xe ở layer 1 (camera chính thấy, ảnh phản chiếu bỏ qua); bỏ kính transmission của xe; xe giảm đa giác (`--simplify true --simplify-ratio 0.15`); pixel ratio ≤ 1.5. Đo: 46 ms → ~10 ms/khung. Bấm F (hoặc `?fps`) để hiện bộ đếm FPS.

- Nhân vật (19/12): 8 nhân vật người nổi tiếng + kỹ năng — bản mẫu `mockup/nhan-vat.html` (ảnh thật Wikimedia, tự thay bằng ảnh chibi nếu có trong `public/nhan-vat/<key>.png`; câu lệnh tạo ảnh ở `public/nhan-vat/HUONG-DAN.md`). Quân cờ = đồ vật kim loại theo nhân vật (`createToken` trong pieces.js): tháp vàng, micro, tên lửa, mũ phớt, chảo, tay like, quả tạ, mũ cao.
- Sửa: bỏ tấm đế trắng trong mô hình cao ốc phụ NYC (mảng trắng dưới chân tòa nhà); bỏ viền neon dọc cạnh tòa tháp Las Vegas.

- Ảnh nhân vật AI (do người dùng tạo): chân dung `public/nhan-vat/<key>.webp` (thẻ chọn nhân vật + bảng người chơi); ảnh toàn thân gốc ở `models-src/figures/`, bản tách nền `public/quan-co/<key>.webp`. Quân cờ hiện là tượng đứng kiểu mica (`createFigure`, luôn quay mặt về camera); quân đồ vật kim loại giữ làm dự phòng. Lincoln đã thay bằng Johnny Dang (kỹ năng: bán nhà/cầm cố được 100%). Bước sau: dựng 3D thật từ ảnh toàn thân (Meshy/Tripo/Spline).

## Việc tiếp theo (gợi ý)
1. ~~Nén mô hình~~ — xong 19/12: 67 MB → 11 MB.
2. Thay nốt khối tự dựng ở Las Vegas (khách sạn, tháp STRAT, đu quay).
3. Tùy chọn "đồ họa thấp" cho máy yếu (tắt phản chiếu nước, bớt cây).
4. Sau khi duyệt hình ảnh: làm luật chơi đầy đủ, màn chọn 2–8 người.
5. Chơi online miễn phí: Cloudflare Pages + Workers/Durable Objects (chỉ đưa lên khi được đồng ý).

## 2026-12-18 — Luật chơi + lật thẻ nhân vật + xúc xắc 2D
- Khách sạn cong Las Vegas: kính màu đồng, vạch tầng, khối sảnh casino, mái + dải neon (landmarks.js `curvedHotel`).
- `src/my-de/game.js`: toàn bộ luật chơi:
  - đi quân, nhận $200 khi qua Xuất Phát;
  - mua đất, tiền thuê (đất / ga / công ty), thuế;
  - Cơ Hội / Khí Vận: 14 + 15 thẻ;
  - tù: 1 hột cần 6, hoặc trả $50, hoặc dùng thẻ; tối đa 3 lần;
  - đổ đôi 3 lần thì vào tù;
  - xây nhà đều, khách sạn, bán nhà, cầm cố / chuộc;
  - tự bán tài sản khi thiếu tiền, phá sản, chiến thắng.
- Bot tự chơi; 8 kỹ năng nhân vật đều đã chạy.
- Màn mở đầu: lật thẻ nhân vật ngẫu nhiên (ảnh + kỹ năng), chọn 2–8 người, VÀO VÁN.
- Kết quả xúc xắc: 2 mặt 2D to + tổng; ở tù: 1 mặt + số.
- Nút "🏠 ĐẤT" để xây, bán, cầm cố. Nút kỹ năng dùng cho Starship và Bếp Địa Ngục.
- `?auto`: chạy cả ván toàn bot thật nhanh để thử luật. Đã thử: 481 lượt tới khi có người thắng, không lỗi.

## 2026-12-18 (tối) — Đổi tên American Billionaire, điều kiện thắng, âm thanh
- Game đổi tên thành **American Billionaire**; bỏ dòng "Cờ tỷ phú · 2–8 người chơi". Logo mới, tiêu đề tab mới.
- 4 điều kiện thắng (theo ý game mẫu, chuyển cho bàn 40 ô):
  - độc quyền 3 nhóm màu;
  - đủ 4 khách sạn (từ 3 khách sạn có vòng sáng cảnh báo);
  - hết 20 / 30 / 50 vòng thì tổng tài sản lớn nhất thắng;
  - còn 1 người không phá sản.
- Hiển thị VÒNG x/y, tổng tài sản từng người, thông báo đỏ khi ai đó sắp thắng, bảng xếp hạng ở màn chiến thắng.
- `src/my-de/audio.js`:
  - nhạc nền và hiệu ứng âm thanh đều tổng hợp bằng Web Audio, không có file ngoài;
  - nút 🎵 / 🔊 ở góc phải, ghi nhớ bằng localStorage.
- Mặt sau thẻ nhân vật là cờ Mỹ treo dọc (SVG).
- Lưu ý: Vite đôi lúc không nhận file sửa bằng script → `touch` file hoặc khởi động lại server.

## 2026-12-18 (khuya) — Chơi online theo phòng
- `server/rooms.js`: máy chủ phòng (WebSocket `/ws`, thư viện `ws`). Chạy chung với Vite qua `vite.config.js` (plugin `ab-rooms`).
  - Có 2 chức năng: quản lý phòng (tạo / vào / sẵn sàng / số vòng / số bot / bắt đầu) và chuyển tin giữa các máy.
  - Mã phòng 5 ký tự.
- `src/my-de/net.js`: kết nối client. `src/my-de/lobby.js`: màn sảnh.
- Luồng chơi:
  1. Đặt tên trong game.
  2. Tạo phòng, hoặc vào bằng link `?room=MÃ` / nhập mã.
  3. Mọi người bấm SẴN SÀNG, chủ phòng bấm BẮT ĐẦU.
  4. Mỗi người tự lật thẻ nhân vật (không trùng nhân vật). Ai chưa lật sau 60 giây thì vẫn vào ván.
- `game.js` tách 2 phần:
  - **hiển thị** (`V.*`): chạy trên mọi máy;
  - **luật** (chỉ chạy trên máy chủ phòng): phát sự kiện bằng `em()`, hỏi người chơi từ xa bằng `askP()`.
- Khách rời phòng giữa ván: bot chơi thay. Chủ phòng thoát: ván kết thúc cho mọi người.
- Vẫn giữ "Chơi với bot" (chơi một mình) và `?auto`.
- Đã thử 2 tab + 1 bot: đồng bộ đúng, khách rời phòng thì bot thay.
- CHƯA làm: đưa lên mạng cho bạn bè ở xa. Link localhost chỉ mở được trên máy này.

## 2026-12-18 — Đưa game lên mạng (Render, miễn phí)
- Link chơi: https://american-billionaire.onrender.com  (gửi link phòng dạng `...onrender.com/?room=MÃ`)
- Mã nguồn: https://github.com/nda2608/american-billionaire (nhánh `main`). Render tự deploy lại mỗi lần push lên `main`.
- Render chạy `npm ci --include=dev && npm run build` rồi `npm start` (= `node server/index.js`: phục vụ `dist/` + phòng chơi `/ws`). Cấu hình ở `render.yaml`.
- Gói Free: ngủ sau ~15 phút không ai vào, lần mở đầu chờ ~50 giây. Phòng lưu trong RAM, server ngủ/khởi động lại thì mất phòng.
- Chạy thử bản build trên máy: `npm run build` rồi `PORT=8090 npm start`.
- Đã thử trên link thật: tạo phòng, khách vào bằng link, sẵn sàng, bắt đầu, lật thẻ, chơi vài lượt — đồng bộ đúng.

## 2026-12-18 — Giao diện trong ván
- Mặc định vào game: ban ngày + góc NGHIÊNG (`?theme=night` để vào ban đêm).
- Tượng nhân vật to hơn (FIG_H 1.6, đế 0.27). Ô có chủ: cắm cờ đuôi nheo màu nhân vật (`createFlag` trong pieces.js, xám khi cầm cố, luôn quay về camera).
- Bộ nút dời sang cột phải `#side`: thẻ điều khiển (lượt, ĐỔ XÚC XẮC, kỹ năng, ĐẤT CỦA TÔI, giao diện, góc nhìn) + khung Nhật ký/Chat. Điện thoại: cột thành thanh đáy.
- `frameCamera()` (preview.js): canh bàn cờ vào khoảng trống giữa bảng người chơi, logo và cột phải bằng `camera.setViewOffset`.
- Nền: thảm cỏ công viên vẽ bằng canvas cho cả ngày và đêm; đêm tối màu + 8 cột đèn công viên có vũng sáng. Bỏ quầng neon dưới bàn cờ.
- Chat trong phòng (chỉ khi chơi online): thẻ 💬 CHAT cạnh Nhật ký, có số tin chưa đọc, chống chèn HTML.
- Còn yếu: màn điện thoại, bảng người chơi 8 người vẫn che một phần bàn cờ.
- (19/12) Bỏ cột đèn công viên; ban đêm dùng quầng ánh trăng dịu phủ lên cỏ (`moonGlow`). Bàn cờ chừa 28px dưới đáy, zoom xa nhất = khung mặc định (`controls.maxDistance = fitDist(29)`).
- (19/12) Chữ ô cờ: mặt ô 320px/đơn vị (vẽ theo hệ 256 rồi scale), tên địa danh & giá to hơn, bỏ dòng tên bang trên ô đất. Chữ các bảng to hơn, nền kính đặc hơn.
- (19/12) Tới lượt mình: tiếng còi trọng tài `sfx.whistle` (tuýt… tuýttt), tab ẩn thì nháy tiêu đề "🔔 TỚI LƯỢT BẠN!". Khung lượt mới (#turn): ảnh nhân vật + tên + dòng nhắc, lượt mình thì vàng phát sáng.
- (19/12) Tin chat mới khi đang ở Nhật ký: tiếng "ting" `sfx.chat`, thẻ CHAT nhấp nháy đỏ + số tin, bong bóng xem trước 5 giây (bấm để mở chat).
