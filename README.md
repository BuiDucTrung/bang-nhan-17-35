# rolexnomistake

Website luyện tập cho dealer roulette. Làm bằng Next.js (App Router), không cần backend hay cơ sở dữ liệu.

## Tính năng

- **Test**
  - *Test bảng 17* / *Test bảng 35*: mỗi lần hiện một phép ngẫu nhiên của bảng đã chọn, từ ×1 đến ×10 hoặc ×20.
  - *Test nâng cao*: phép ngẫu nhiên của bảng 17 hoặc 35.
  - Trả lời xong, website báo đúng/sai kèm đáp án đúng. Bấm **Tiếp theo** để sang câu mới.
  - Đếm đúng, sai, chuỗi đúng, kỷ lục chuỗi (lưu trên trình duyệt). Phép làm sai được hỏi lại nhiều hơn.
- **Wager**: minh hoạ từng loại cược trên layout roulette châu Âu, nhìn từ phía dealer (số 0 bên phải, ô 2 to 1 bên trái, cược ngoài ở phía khách). Bấm một loại cược để xem các số được phủ, vị trí đặt chip và tỉ lệ trả thưởng.
  - Cược trong: Straight-up 35:1, Split 17:1, Street 11:1, Corner 8:1, Six line 5:1.
  - Cược trong có số 0: Split 0/1, 0/2, 0/3 17:1, Street (trio) 0-1-2, 0-2-3 11:1, First four 0-1-2-3 8:1.
  - Cược ngoài: Column 2:1, Dozen 2:1, 1-18 / 19-36 / Odd / Even / Red / Black 1:1.
- **Picture bet**: minh hoạ các thế cược thường gặp (21, 25, 30, 33, 42, 43, 51, 52, 60, 67, 68, 69, 77, 80, 86, 100, 101, 102, 103, 116, 135, 141, 156, 165) trên phần layout gần số 0, nhìn từ phía dealer. Mỗi loại cược con có màu chip riêng, kèm bảng cộng ra tổng tiền trả cho chip 1 đơn vị.

## Chạy trên máy

```bash
npm install
npm run dev
```

Mở http://localhost:3000

## Deploy lên Vercel

1. Đẩy code lên GitHub.
2. Vào https://vercel.com/new, chọn **Import** repository này.
3. Vercel tự nhận Next.js, giữ nguyên cài đặt mặc định và bấm **Deploy**.

Nếu project trên Vercel trước đây có gắn cơ sở dữ liệu Neon, có thể gỡ nó trong **Storage** vì website không còn dùng tới.
