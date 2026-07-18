/* ===================================================
   BOOK TRACKER - Frontend Logic (Vanilla JavaScript)
   เชื่อมต่อกับ Google Apps Script ผ่าน Fetch API
   =================================================== */

// ⚠️ ต้องเปลี่ยนเป็น URL ที่ได้จากการ Deploy Google Apps Script เป็น Web App
const API_URL = "https://script.google.com/macros/s/AKfycbxopgCq_WpG20EFqppbpOi9Soea91IhWyEnwnqeFao8J8QWE2C5Bf13mQSyoXuibvyJLg/exec";

// ตัวแปรเก็บข้อมูลหนังสือทั้งหมดที่ดึงมาจาก Backend (ใช้เป็น Cache ฝั่ง Client)
let allBooks = [];
// ตัวแปรเก็บ Book ID ที่กำลังจะลบ (ใช้ตอนกดยืนยันใน Modal)
let bookIdToDelete = null;

/* =========================================
   เมื่อโหลดหน้าเว็บเสร็จ ให้ดึงข้อมูลหนังสือทันที
   ========================================= */
document.addEventListener("DOMContentLoaded", () => {
  fetchBooks();

  // ผูก Event การค้นหาแบบ Real-time (พิมพ์แล้วค้นหาทันที)
  document.getElementById("searchInput").addEventListener("input", handleSearch);

  // ผูก Event การ Preview เปอร์เซ็นต์แบบ Real-time ในฟอร์ม
  document.getElementById("totalPages").addEventListener("input", updateProgressPreview);
  document.getElementById("pagesRead").addEventListener("input", updateProgressPreview);
});

/* =========================================
   showLoading() / hideLoading()
   แสดง/ซ่อน Loading Overlay ระหว่างรอ Backend ประมวลผล
   ========================================= */
function showLoading() {
  document.getElementById("loadingOverlay").classList.remove("d-none");
}
function hideLoading() {
  document.getElementById("loadingOverlay").classList.add("d-none");
}

/* =========================================
   showToast(message, type)
   แสดงข้อความแจ้งเตือนแบบ Bootstrap Toast
   type: "success" | "danger" | "warning"
   ========================================= */
function showToast(message, type = "success") {
  const toastEl = document.getElementById("appToast");
  const toastBody = document.getElementById("toastBody");

  toastEl.className = `toast align-items-center text-white border-0 bg-${type}`;
  toastBody.textContent = message;

  const toast = new bootstrap.Toast(toastEl, { delay: 3000 });
  toast.show();
}

/* =========================================
   fetchBooks()
   ดึงข้อมูลหนังสือทั้งหมดจาก Google Apps Script (doGet -> getBooks)
   ========================================= */
async function fetchBooks() {
  showLoading();
  try {
    const response = await fetch(`${API_URL}?action=getBooks`);
    const result = await response.json();

    if (result.success) {
      allBooks = result.books;
      renderBooks(allBooks);
      updateDashboard(allBooks);
    } else {
      showToast(result.message || "ไม่สามารถโหลดข้อมูลได้", "danger");
    }
  } catch (error) {
    showToast("เกิดข้อผิดพลาดในการเชื่อมต่อ: " + error.message, "danger");
  } finally {
    hideLoading();
  }
}

/* =========================================
   renderBooks(books)
   แสดงรายการหนังสือเป็น Card ในหน้าเว็บ
   ========================================= */
function renderBooks(books) {
  const container = document.getElementById("bookContainer");
  const emptyState = document.getElementById("emptyState");
  const countLabel = document.getElementById("bookCountLabel");

  container.innerHTML = ""; // เคลียร์ของเดิมก่อนวาดใหม่
  countLabel.textContent = `ทั้งหมด ${books.length} เล่ม`;

  if (books.length === 0) {
    emptyState.classList.remove("d-none");
    return;
  }
  emptyState.classList.add("d-none");

  books.forEach((book) => {
    const badgeClass = getBadgeClass(book.status);
    const col = document.createElement("div");
    col.className = "col-12 col-md-6 col-lg-4";

    col.innerHTML = `
      <div class="card book-card">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-start">
            <div>
              <p class="book-title mb-0">${escapeHtml(book.bookName)}</p>
              <p class="book-meta">${escapeHtml(book.author)} • ${escapeHtml(book.category)}</p>
            </div>
            <span class="badge ${badgeClass}">${book.status}</span>
          </div>

          <div class="progress mb-1" style="height: 10px;">
            <div class="progress-bar bg-success" style="width: ${book.progress}%"></div>
          </div>
          <div class="book-progress-label mb-3">
            <span>${book.progress}%</span>
            <span>${book.pagesRead} / ${book.totalPages} หน้า</span>
          </div>

          <div class="mt-auto d-flex gap-2">
            <button class="btn btn-sm btn-outline-primary flex-fill" onclick="openEditModal('${book.bookId}')">
              <i class="bi bi-pencil-fill me-1"></i>แก้ไข
            </button>
            <button class="btn btn-sm btn-outline-danger flex-fill" onclick="openDeleteModal('${book.bookId}', '${escapeHtml(book.bookName)}')">
              <i class="bi bi-trash-fill me-1"></i>ลบ
            </button>
          </div>
        </div>
      </div>
    `;

    container.appendChild(col);
  });
}

/* =========================================
   getBadgeClass(status)
   คืนค่า CSS Class ของ Badge ตามสถานะ
   ========================================= */
function getBadgeClass(status) {
  if (status === "อ่านจบ") return "badge-done";
  if (status === "กำลังอ่าน") return "badge-reading";
  return "badge-notyet";
}

/* =========================================
   escapeHtml(str)
   ป้องกัน HTML Injection เมื่อแสดงข้อมูลที่ผู้ใช้กรอกเอง
   ========================================= */
function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* =========================================
   updateDashboard(books)
   คำนวณและอัปเดตตัวเลขสรุปในการ์ด Summary
   ========================================= */
function updateDashboard(books) {
  const total = books.length;
  const done = books.filter(b => b.status === "อ่านจบ").length;
  const reading = books.filter(b => b.status === "กำลังอ่าน").length;
  const notYet = books.filter(b => b.status === "ยังไม่อ่าน").length;

  document.getElementById("statTotal").textContent = total;
  document.getElementById("statDone").textContent = done;
  document.getElementById("statReading").textContent = reading;
  document.getElementById("statNotYet").textContent = notYet;
}

/* =========================================
   handleSearch()
   ค้นหาหนังสือแบบ Real-time จากข้อมูลที่มีอยู่ใน Cache (Client-side Filter)
   เพื่อความรวดเร็ว ไม่ต้องเรียก API ทุกครั้งที่พิมพ์
   ========================================= */
function handleSearch() {
  const keyword = document.getElementById("searchInput").value.toLowerCase().trim();

  if (keyword === "") {
    renderBooks(allBooks);
    return;
  }

  const filtered = allBooks.filter(book =>
    book.bookName.toLowerCase().includes(keyword) ||
    book.author.toLowerCase().includes(keyword) ||
    book.category.toLowerCase().includes(keyword)
  );

  renderBooks(filtered);
}

function clearSearch() {
  document.getElementById("searchInput").value = "";
  renderBooks(allBooks);
}

/* =========================================
   updateProgressPreview()
   คำนวณเปอร์เซ็นต์แบบ Real-time ขณะกรอกฟอร์ม (ก่อนกดบันทึก)
   ========================================= */
function updateProgressPreview() {
  const totalPages = Number(document.getElementById("totalPages").value) || 0;
  const pagesRead = Number(document.getElementById("pagesRead").value) || 0;

  let progress = 0;
  if (totalPages > 0) {
    progress = Math.round((pagesRead / totalPages) * 100);
    if (progress > 100) progress = 100;
  }

  const bar = document.getElementById("previewProgressBar");
  bar.style.width = progress + "%";
  bar.textContent = progress + "%";
}

/* =========================================
   openAddModal()
   เปิด Modal สำหรับเพิ่มหนังสือใหม่ (เคลียร์ฟอร์มให้ว่าง)
   ========================================= */
function openAddModal() {
  document.getElementById("modalTitle").innerHTML = '<i class="bi bi-plus-circle-fill me-2"></i>เพิ่มหนังสือใหม่';
  document.getElementById("bookForm").reset();
  document.getElementById("bookId").value = "";
  updateProgressPreview();
}

/* =========================================
   openEditModal(bookId)
   เปิด Modal พร้อมดึงข้อมูลเดิมของหนังสือมาแสดงในฟอร์ม (Pre-filled Form)
   ========================================= */
function openEditModal(bookId) {
  const book = allBooks.find(b => b.bookId === bookId);
  if (!book) return;

  document.getElementById("modalTitle").innerHTML = '<i class="bi bi-pencil-fill me-2"></i>แก้ไขข้อมูลหนังสือ';
  document.getElementById("bookId").value = book.bookId;
  document.getElementById("bookName").value = book.bookName;
  document.getElementById("author").value = book.author;
  document.getElementById("category").value = book.category;
  document.getElementById("totalPages").value = book.totalPages;
  document.getElementById("pagesRead").value = book.pagesRead;

  updateProgressPreview();

  const modal = new bootstrap.Modal(document.getElementById("bookModal"));
  modal.show();
}

/* =========================================
   saveBook()
   บันทึกข้อมูลหนังสือ (เพิ่มใหม่ หรือ แก้ไข) ผ่าน Fetch API
   ตรวจสอบ Validation ก่อนส่งข้อมูลไปยัง Backend เสมอ
   ========================================= */
async function saveBook() {
  const bookId = document.getElementById("bookId").value;
  const bookName = document.getElementById("bookName").value.trim();
  const author = document.getElementById("author").value.trim();
  const category = document.getElementById("category").value;
  const totalPages = document.getElementById("totalPages").value;
  const pagesRead = document.getElementById("pagesRead").value || 0;

  // ตรวจสอบข้อมูลที่จำเป็น (Client-side Validation)
  if (!bookName || !totalPages || Number(totalPages) <= 0) {
    showToast("กรุณากรอกชื่อหนังสือและจำนวนหน้าทั้งหมดให้ถูกต้อง", "warning");
    return;
  }

  if (Number(pagesRead) > Number(totalPages)) {
    showToast("จำนวนหน้าที่อ่านต้องไม่เกินจำนวนหน้าทั้งหมด", "warning");
    return;
  }

  const payload = {
    action: bookId ? "updateBook" : "addBook",
    bookId: bookId,
    bookName: bookName,
    author: author,
    category: category,
    totalPages: totalPages,
    pagesRead: pagesRead
  };

  showLoading();
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain" }, // ใช้ text/plain เพื่อหลีกเลี่ยงปัญหา CORS Preflight ของ Apps Script
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (result.success) {
      showToast(result.message, "success");
      bootstrap.Modal.getInstance(document.getElementById("bookModal")).hide();
      fetchBooks(); // โหลดข้อมูลใหม่ทั้งหมดเพื่ออัปเดตหน้าจอ
    } else {
      showToast(result.message || "เกิดข้อผิดพลาด", "danger");
    }
  } catch (error) {
    showToast("เกิดข้อผิดพลาดในการเชื่อมต่อ: " + error.message, "danger");
  } finally {
    hideLoading();
  }
}

/* =========================================
   openDeleteModal(bookId, bookName)
   เปิด Modal ยืนยันการลบ พร้อมเก็บ bookId ไว้ใช้ตอนกดยืนยัน
   ========================================= */
function openDeleteModal(bookId, bookName) {
  bookIdToDelete = bookId;
  document.getElementById("deleteBookName").textContent = bookName;

  const modal = new bootstrap.Modal(document.getElementById("deleteModal"));
  modal.show();
}

/* =========================================
   confirmDelete()
   ส่งคำขอลบหนังสือไปยัง Backend หลังผู้ใช้กดยืนยัน
   ========================================= */
async function confirmDelete() {
  if (!bookIdToDelete) return;

  showLoading();
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ action: "deleteBook", bookId: bookIdToDelete })
    });

    const result = await response.json();

    if (result.success) {
      showToast(result.message, "success");
      bootstrap.Modal.getInstance(document.getElementById("deleteModal")).hide();
      fetchBooks();
    } else {
      showToast(result.message || "เกิดข้อผิดพลาด", "danger");
    }
  } catch (error) {
    showToast("เกิดข้อผิดพลาดในการเชื่อมต่อ: " + error.message, "danger");
  } finally {
    hideLoading();
    bookIdToDelete = null;
  }
}