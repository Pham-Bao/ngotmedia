import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  QueryList,
  ViewChild,
  ViewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnhBoSuuTap, danhSachAnh } from '../du-lieu-anh';

interface DichVuNoiBat {
  ten: string;
  moTa: string;
}

const SO_COT_TUONG = 5;
const SO_ANH_TUONG = 60;

// Tường ảnh và dải ảnh nổi bật đều cắt khung dọc 3:4 — ưu tiên ảnh dọc để không
// bị cắt mất nhiều, rồi lấy rải đều qua cả danh sách để có đủ các nhóm.
const anhDoc = danhSachAnh.filter((anh) => anh.cao > anh.rong);
const nguonAnhDoc = anhDoc.length >= 10 ? anhDoc : danhSachAnh;

// Các bộ ảnh mới nhất, nhận diện theo tiền tố tên file — được ưu tiên trên trang chủ.
// Khi thêm bộ ảnh mới: đặt tên file theo một tiền tố riêng rồi bổ sung vào đây.
const TIEN_TO_BO_MOI = ['viet-duc-', 'viet-nam-ba-lan-', 'greenfield-', 'cao-dang-', 'HAN01'];

// Ảnh chọn tay cho mục "Một vài khoảnh khắc gần đây" (tên file trong public/anh/<nhom>/).
const ANH_NOI_BAT_CHON = [
  'viet-duc-04.jpg',
  'viet-nam-ba-lan-27.jpg',
  'greenfield-16.jpg',
  'cao-dang-img9901.jpg',
  'viet-duc-18.jpg',
  'viet-nam-ba-lan-37.jpg',
  'viet-duc-38.jpg',
  'HAN01298.jpg',
];

function tenFile(anh: AnhBoSuuTap): string {
  return decodeURIComponent(anh.file.slice(anh.file.lastIndexOf('/') + 1));
}

const laAnhMoi = (anh: AnhBoSuuTap) =>
  TIEN_TO_BO_MOI.some((tienTo) => tenFile(anh).startsWith(tienTo));

function layRaiDeu<T>(ds: T[], soLuong: number): T[] {
  if (ds.length <= soLuong) {
    return ds;
  }
  const buoc = ds.length / soLuong;
  return Array.from({ length: soLuong }, (_, i) => ds[Math.floor(i * buoc)]);
}

// Xen kẽ hai danh sách: cứ `nhip` ảnh của `a` thì chèn 1 ảnh của `b`.
function xenKe<T>(a: T[], b: T[], nhip: number): T[] {
  const ketQua: T[] = [];
  let j = 0;
  a.forEach((x, i) => {
    ketQua.push(x);
    if ((i + 1) % nhip === 0 && j < b.length) {
      ketQua.push(b[j++]);
    }
  });
  return ketQua.concat(b.slice(j));
}

// Tường ảnh: khoảng 2/3 là ảnh từ các bộ mới, phần còn lại lấy từ ảnh cũ để giữ đủ phong cách.
function chonAnhChoTuong(soLuong: number): AnhBoSuuTap[] {
  const docMoi = nguonAnhDoc.filter(laAnhMoi);
  const docCu = nguonAnhDoc.filter((anh) => !laAnhMoi(anh));
  const soMoi = Math.min(docMoi.length, Math.round((soLuong * 2) / 3));
  const moi = layRaiDeu(docMoi, soMoi);
  const cu = layRaiDeu(docCu, soLuong - moi.length);
  return xenKe(moi, cu, 2);
}

function chonAnhNoiBat(): AnhBoSuuTap[] {
  const daChon = ANH_NOI_BAT_CHON.map((ten) =>
    danhSachAnh.find((anh) => tenFile(anh) === ten),
  ).filter((anh): anh is AnhBoSuuTap => !!anh);
  return daChon.length >= 4 ? daChon : layRaiDeu(nguonAnhDoc.slice(3), 8);
}

function ucln(a: number, b: number): number {
  return b === 0 ? a : ucln(b, a % b);
}

// Ảnh chụp liền nhau thường gần giống nhau — đảo thứ tự theo một bước nhảy nguyên tố
// cùng nhau với độ dài danh sách để các ảnh cạnh nhau trên tường đến từ những chỗ xa nhau.
function daoThuTu<T>(ds: T[]): T[] {
  const n = ds.length;
  let buoc = Math.max(1, Math.round(n * 0.38));
  while (n > 1 && ucln(buoc, n) !== 1) {
    buoc++;
  }
  return ds.map((_, i) => ds[(i * buoc) % n]);
}

function chiaCotTuongAnh(): string[][] {
  const anhChoTuong = daoThuTu(chonAnhChoTuong(SO_ANH_TUONG));
  const cot: string[][] = Array.from({ length: SO_COT_TUONG }, () => []);
  anhChoTuong.forEach((anh, i) => cot[i % SO_COT_TUONG].push(anh.nho));
  return cot;
}

function lamMuot(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Hằng số trôi (px/khung hình) và độ nhạy với tốc độ cuộn của từng cột —
// dấu xen kẽ để các cột trôi ngược hướng nhau, giống hiệu ứng bức tường ảnh.
const TROI_COT = [0.1, -0.07, 0.13, -0.09, 0.08];
const NHAY_CUON_COT = [0.55, -0.4, 0.7, -0.5, 0.45];

@Component({
  imports: [RouterLink],
  selector: 'app-trang-chu',
  styleUrl: './trang-chu.scss',
  templateUrl: './trang-chu.html',
})
export class TrangChu implements AfterViewInit, OnDestroy {
  protected readonly cotTuongAnh = chiaCotTuongAnh();
  protected readonly tongSoAnh = danhSachAnh.length;

  protected readonly anhNoiBat = chonAnhNoiBat();

  protected readonly dichVuNoiBat: DichVuNoiBat[] = [
    { ten: 'Chân dung cá nhân', moTa: 'Tôn dáng và cá tính riêng của bạn.' },
    { ten: 'Ảnh cưới & couple', moTa: 'Lưu giữ khoảnh khắc ngọt ngào của hai người.' },
    { ten: 'Gia đình', moTa: 'Bộ ảnh ấm áp, tự nhiên, lưu giữ sum vầy.' },
    { ten: 'Sản phẩm & thương hiệu', moTa: 'Ảnh chuyên nghiệp cho thương hiệu của bạn.' },
  ];

  protected readonly cacBuocQuyTrinh = [
    { so: '01', ten: 'Đặt lịch', moTa: 'Nhắn Zalo hoặc điền form để chọn gói và thời gian chụp.' },
    { so: '02', ten: 'Chụp hình', moTa: 'Ê-kíp Ngọt Media đồng hành, hỗ trợ dáng và concept.' },
    { so: '03', ten: 'Nhận ảnh', moTa: 'Nhận bộ ảnh đã chỉnh sửa trong 3–7 ngày làm việc.' },
  ];

  @ViewChildren('revealEl') private cacPhanTuReveal!: QueryList<ElementRef<HTMLElement>>;
  @ViewChild('tuongKhung') private tuongKhungRef!: ElementRef<HTMLElement>;
  @ViewChild('tuongPlate') private tuongPlateRef!: ElementRef<HTMLElement>;
  @ViewChildren('cotTrack') private cacTrackRef!: QueryList<ElementRef<HTMLElement>>;

  private quanSatReveal?: IntersectionObserver;
  private caoTrack: number[] = [];
  private offsetCot: number[] = [];
  private scrollTruoc = 0;
  private van = 0;
  private dangChay = false;
  private idKhungHinh = 0;

  ngAfterViewInit(): void {
    this.quanSatReveal = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('hien-ra');
            this.quanSatReveal?.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.1 },
    );
    this.cacPhanTuReveal.forEach((phanTu) => this.quanSatReveal?.observe(phanTu.nativeElement));

    this.offsetCot = this.cotTuongAnh.map(() => 0);
    this.caoTrack = this.cotTuongAnh.map(() => 0);
    this.scrollTruoc = window.scrollY;
    this.dangChay = true;
    this.idKhungHinh = requestAnimationFrame(this.chayKhungHinh);
  }

  private readonly chayKhungHinh = (): void => {
    if (!this.dangChay) {
      return;
    }

    const y = window.scrollY;
    const doLech = Math.max(-80, Math.min(80, y - this.scrollTruoc));
    this.scrollTruoc = y;
    this.van += (doLech - this.van) * 0.12;
    if (Math.abs(this.van) < 0.01) {
      this.van = 0;
    }

    const giamChuyenDong = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!giamChuyenDong) {
      this.cacTrackRef.forEach((track, i) => {
        const el = track.nativeElement;
        if (!this.caoTrack[i]) {
          this.caoTrack[i] = el.scrollHeight / 2 || 1;
        }
        const cao = this.caoTrack[i];
        this.offsetCot[i] +=
          TROI_COT[i % TROI_COT.length] - this.van * NHAY_CUON_COT[i % NHAY_CUON_COT.length];

        let t = this.offsetCot[i] % cao;
        if (t > 0) {
          t -= cao;
        } else if (t < -cao) {
          t += cao;
        }
        el.style.transform = `translate3d(0, ${t.toFixed(2)}px, 0)`;
      });
    }

    const khung = this.tuongKhungRef.nativeElement;
    const tongQuangDuong = khung.offsetHeight - window.innerHeight;
    const rect = khung.getBoundingClientRect();
    const tienDo = Math.max(0, Math.min(1, -rect.top / (tongQuangDuong || 1)));
    const doHien = 1 - lamMuot(0.45, 0.85, tienDo);
    const plate = this.tuongPlateRef.nativeElement;
    plate.style.opacity = doHien.toFixed(3);
    plate.style.transform = `translateY(${((1 - doHien) * -28).toFixed(1)}px)`;

    this.idKhungHinh = requestAnimationFrame(this.chayKhungHinh);
  };

  ngOnDestroy(): void {
    this.dangChay = false;
    cancelAnimationFrame(this.idKhungHinh);
    this.quanSatReveal?.disconnect();
  }
}
