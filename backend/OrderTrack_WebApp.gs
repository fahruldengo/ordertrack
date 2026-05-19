// ============================================================
//  OrderTrack — Google Apps Script Web App Backend v2.0
//  Deploy: Execute as "Me" | Who has access: "Anyone"
// ============================================================

const SHEET_ORDERS    = "Orders";
const SHEET_INVENTORY = "Inventory";
const SHEET_CUSTOMERS = "Customers";

const HEADERS_ORDERS    = ["Order ID","Customer Name","Customer Email","Order Date","Total (USD)","Status","Created At","Updated At"];
const HEADERS_INVENTORY = ["Product ID","Name","Category","Stock","Price (USD)","Cost (USD)","Status","Supplier","Last Updated"];
const HEADERS_CUSTOMERS = ["Customer ID","Name","Email","Phone","City","Total Orders","Total Spent","Status","Join Date","Last Order"];

// ─── CORS / Response ─────────────────────────────────────────
function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// ─── doGet ───────────────────────────────────────────────────
function doGet(e) {
  try {
    const action = e.parameter.action || "getOrders";
    const q      = e.parameter.q      || "";

    if (action === "getOrders")    return jsonResponse(getAllRows(SHEET_ORDERS,    HEADERS_ORDERS,    rowToOrder));
    if (action === "getInventory") return jsonResponse(getAllRows(SHEET_INVENTORY, HEADERS_INVENTORY, rowToInventory));
    if (action === "getCustomers") return jsonResponse(getAllRows(SHEET_CUSTOMERS, HEADERS_CUSTOMERS, rowToCustomer));
    if (action === "getMetrics")   return jsonResponse(getMetrics());
    if (action === "searchOrders") return jsonResponse(searchOrders(q));

    return jsonResponse({ error: "Unknown action: " + action });
  } catch (err) {
    return jsonResponse({ error: err.message });
  }
}

// ─── doPost ──────────────────────────────────────────────────
function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const action  = payload.action;

    if (action === "addOrder")      return jsonResponse(addOrder(payload.data));
    if (action === "updateOrder")   return jsonResponse(updateOrder(payload.id, payload.data));
    if (action === "deleteOrder")   return jsonResponse(deleteRow(SHEET_ORDERS, payload.id, 0));
    if (action === "updateStatus")  return jsonResponse(updateOrderStatus(payload.id, payload.status));

    return jsonResponse({ error: "Unknown action: " + action });
  } catch (err) {
    return jsonResponse({ error: err.message });
  }
}

// ─── Sheet Helper ─────────────────────────────────────────────
function getSheet(name, headers) {
  const ss    = SpreadsheetApp.getActiveSpreadsheet();
  let   sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    const hr = sheet.getRange(1, 1, 1, headers.length);
    hr.setBackground("#1e3a5f").setFontColor("#ffffff").setFontWeight("bold");
    sheet.setFrozenRows(1);
    sheet.setColumnWidths(1, headers.length, 140);
  }
  return sheet;
}

// ─── Generic Read ─────────────────────────────────────────────
function getAllRows(sheetName, headers, mapFn) {
  const sheet = getSheet(sheetName, headers);
  const last  = sheet.getLastRow();
  if (last < 2) return { success: true, data: [] };
  const rows = sheet.getRange(2, 1, last - 1, headers.length).getValues();
  return { success: true, data: rows.filter(r => r[0]).map(mapFn) };
}

// ─── Row Mappers ──────────────────────────────────────────────
function rowToOrder(r) {
  return { id: r[0], name: r[1], email: r[2], date: r[3], total: r[4], status: r[5], createdAt: r[6], updatedAt: r[7] };
}
function rowToInventory(r) {
  return { id: r[0], name: r[1], category: r[2], stock: r[3], price: r[4], cost: r[5], status: r[6], supplier: r[7], lastUpdated: r[8] };
}
function rowToCustomer(r) {
  return { id: r[0], name: r[1], email: r[2], phone: r[3], city: r[4], totalOrders: r[5], totalSpent: r[6], status: r[7], joinDate: r[8], lastOrder: r[9] };
}

// ─── Generate ID ──────────────────────────────────────────────
function genOrderId(sheet) {
  const year = new Date().getFullYear();
  const last  = sheet.getLastRow();
  let seq = 1;
  if (last > 1) {
    const ids  = sheet.getRange(2, 1, last - 1, 1).getValues().flat();
    const nums = ids.filter(id => String(id).includes("ORD-" + year + "-"))
                    .map(id => parseInt(String(id).split("-").pop(), 10))
                    .filter(n => !isNaN(n));
    if (nums.length > 0) seq = Math.max(...nums) + 1;
  }
  return "#ORD-" + year + "-" + String(seq).padStart(3, "0");
}

// ─── Orders CRUD ──────────────────────────────────────────────
function addOrder(data) {
  const sheet = getSheet(SHEET_ORDERS, HEADERS_ORDERS);
  const now   = new Date().toISOString();
  const id    = genOrderId(sheet);
  sheet.appendRow([id, data.name, data.email, data.date, parseFloat(data.total), data.status, now, now]);
  colorOrderRow(sheet, sheet.getLastRow(), data.status);
  return { success: true, id: id };
}

function updateOrder(orderId, data) {
  const sheet = getSheet(SHEET_ORDERS, HEADERS_ORDERS);
  const row   = findRow(sheet, orderId);
  if (!row) return { success: false, error: "Order not found" };
  sheet.getRange(row, 2).setValue(data.name);
  sheet.getRange(row, 3).setValue(data.email);
  sheet.getRange(row, 4).setValue(data.date);
  sheet.getRange(row, 5).setValue(parseFloat(data.total));
  sheet.getRange(row, 6).setValue(data.status);
  sheet.getRange(row, 8).setValue(new Date().toISOString());
  colorOrderRow(sheet, row, data.status);
  return { success: true };
}

function updateOrderStatus(orderId, status) {
  const sheet = getSheet(SHEET_ORDERS, HEADERS_ORDERS);
  const row   = findRow(sheet, orderId);
  if (!row) return { success: false, error: "Order not found" };
  sheet.getRange(row, 6).setValue(status);
  sheet.getRange(row, 8).setValue(new Date().toISOString());
  colorOrderRow(sheet, row, status);
  return { success: true };
}

function deleteRow(sheetName, id, colIdx) {
  const sheet = getSheet(sheetName, []);
  const row   = findRow(sheet, id, colIdx);
  if (!row) return { success: false, error: "Record not found" };
  sheet.deleteRow(row);
  return { success: true };
}

function searchOrders(q) {
  const result = getAllRows(SHEET_ORDERS, HEADERS_ORDERS, rowToOrder);
  const query  = q.toLowerCase();
  return {
    success: true,
    data: query ? result.data.filter(o =>
      [o.id, o.name, o.email].some(v => String(v).toLowerCase().includes(query))
    ) : result.data
  };
}

// ─── Metrics ──────────────────────────────────────────────────
function getMetrics() {
  const orders = getAllRows(SHEET_ORDERS, HEADERS_ORDERS, rowToOrder).data;
  const m = { total: orders.length, pending: 0, shipped: 0, delivered: 0, cancelled: 0, revenue: 0 };
  orders.forEach(o => {
    m.revenue += parseFloat(o.total) || 0;
    if (o.status === "Pending")   m.pending++;
    if (o.status === "Shipped")   m.shipped++;
    if (o.status === "Delivered") m.delivered++;
    if (o.status === "Cancelled") m.cancelled++;
  });
  return { success: true, metrics: m };
}

// ─── Helpers ──────────────────────────────────────────────────
function findRow(sheet, id, col = 0) {
  const last = sheet.getLastRow();
  if (last < 2) return null;
  const ids = sheet.getRange(2, col + 1, last - 1, 1).getValues().flat();
  const idx = ids.lastIndexOf(id);
  return idx < 0 ? null : idx + 2;
}

function colorOrderRow(sheet, rowNum, status) {
  const map = {
    Delivered: { bg: "#e6f4ea", font: "#137333" },
    Shipped:   { bg: "#e8f0fe", font: "#1a56db" },
    Pending:   { bg: "#fef9e7", font: "#b45309" },
    Cancelled: { bg: "#fce8e6", font: "#c5221f" },
  };
  const c = map[status];
  if (!c) return;
  sheet.getRange(rowNum, 6).setBackground(c.bg).setFontColor(c.font).setFontWeight("bold");
}

// ─── Seed Data ────────────────────────────────────────────────
function seedSampleData() {
  // Orders
  const oSheet = getSheet(SHEET_ORDERS, HEADERS_ORDERS);
  oSheet.clear(); oSheet.appendRow(HEADERS_ORDERS);
  styleHeader(oSheet, HEADERS_ORDERS.length);
  const orders = [
    ["Sarah Johnson","sarah.j@email.com","2024-01-15",2450,"Delivered"],
    ["Michael Chen","m.chen@email.com","2024-01-18",890,"Shipped"],
    ["Amanda Torres","a.torres@mail.com","2024-01-22",3120,"Pending"],
    ["James Whitmore","j.white@corp.com","2024-01-25",560,"Cancelled"],
    ["Priya Sharma","priya.s@tech.io","2024-02-03",1780,"Delivered"],
    ["Carlos Rivera","c.rivera@biz.co","2024-02-07",4200,"Pending"],
    ["Emily Park","emily.p@web.net","2024-02-11",930,"Shipped"],
    ["David Okonkwo","d.okon@ng.com","2024-02-14",2100,"Delivered"],
    ["Yuki Tanaka","y.tanaka@jp.co","2024-03-01",750,"Pending"],
    ["Fatima Al-Hassan","fatima@ae.net","2024-03-05",5340,"Delivered"],
    ["Lucas Menezes","l.menezes@br.io","2024-03-08",1210,"Shipped"],
    ["Olivia Bennett","o.bennett@uk.co","2024-03-12",670,"Cancelled"],
  ];
  const now = new Date().toISOString();
  orders.forEach(r => {
    const id = genOrderId(oSheet);
    oSheet.appendRow([id, r[0], r[1], r[2], r[3], r[4], now, now]);
    colorOrderRow(oSheet, oSheet.getLastRow(), r[4]);
  });

  // Inventory
  const iSheet = getSheet(SHEET_INVENTORY, HEADERS_INVENTORY);
  iSheet.clear(); iSheet.appendRow(HEADERS_INVENTORY);
  styleHeader(iSheet, HEADERS_INVENTORY.length);
  [
    ["PRD-001","Wireless Headphones","Electronics",45,89.99,42.00,"In Stock","TechCorp Ltd"],
    ["PRD-002","USB-C Hub 7-in-1","Electronics",8,49.99,22.00,"Low Stock","TechCorp Ltd"],
    ["PRD-003","Laptop Stand Adjustable","Accessories",62,39.99,18.00,"In Stock","DeskPro Intl"],
    ["PRD-004","Mechanical Keyboard","Peripherals",0,129.99,58.00,"Out of Stock","InputGear Co"],
    ["PRD-005","Webcam 1080p HD","Electronics",23,69.99,30.00,"In Stock","VisualTech"],
    ["PRD-006","Desk Lamp LED","Office",5,34.99,15.00,"Low Stock","LightHouse Inc"],
    ["PRD-007","Ergonomic Mouse","Peripherals",38,59.99,25.00,"In Stock","InputGear Co"],
    ["PRD-008","Monitor Privacy Filter","Accessories",14,44.99,19.00,"In Stock","ShieldTech"],
    ["PRD-009","Cable Management Kit","Accessories",3,19.99,7.00,"Low Stock","OrganizeIt Co"],
    ["PRD-010","Smart Power Strip","Electronics",29,54.99,24.00,"In Stock","PowerSafe Ltd"],
  ].forEach(r => iSheet.appendRow([...r, today()]));

  SpreadsheetApp.getUi().alert("✅ Data sample berhasil ditambahkan ke 2 sheet (Orders & Inventory)!");
}

function styleHeader(sheet, cols) {
  const hr = sheet.getRange(1, 1, 1, cols);
  hr.setBackground("#1e3a5f").setFontColor("#ffffff").setFontWeight("bold");
  sheet.setFrozenRows(1);
}

function today() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
}

// ─── Custom Menu ──────────────────────────────────────────────
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("📦 OrderTrack")
    .addItem("Isi Data Sample", "seedSampleData")
    .addToUi();
}
