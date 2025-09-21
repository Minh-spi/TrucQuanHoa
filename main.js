// main.js
// D3 đã được tải thông qua CDN trong index.html, nên 'd3' có sẵn toàn cục.

const chartArea = d3.select("#chartArea");
const titleElement = d3.select(".title");
const legendArea = d3.select("#legendArea"); // Lấy thẻ legend bằng id

/**
 * Hàm loadChart này sẽ được gọi khi click vào các nút sidebar.
 * Nó sẽ xóa biểu đồ cũ, cập nhật tiêu đề, và tải biểu đồ mới.
 * @param {HTMLElement} buttonElement - Nút HTML đã được click.
 * @param {string} chartFileName - Tên file JavaScript của biểu đồ (ví dụ: '1. Doanh số bán hàng theo Mặt hàng.js').
 */
window.loadChart = async function(buttonElement, chartFileName) {
    // 1. Xóa nội dung biểu đồ cũ
    chartArea.selectAll("*").remove(); // Xóa tất cả các phần tử con (bao gồm SVG)
    chartArea.text(""); // Xóa bất kỳ văn bản placeholder nào

    // 2. Cập nhật tiêu đề biểu đồ
    const chartTitle = buttonElement.querySelector(".tooltip").textContent;
    titleElement.text(chartTitle);

    // 3. Xóa nội dung chú thích cũ
    legendArea.html("Chú thích sẽ hiển thị ở đây");

    // 4. Định nghĩa đường dẫn đến file JS của biểu đồ và file dữ liệu
    const chartPath = `./charts/${chartFileName}`;
    const dataPath = './data_ggsheet - data.csv'; // File dữ liệu nằm ở thư mục gốc

    try {
        // 5. Tải động module JavaScript của biểu đồ
        // `import()` trả về một Promise mà resolve với module đã tải.
        // Cần `await` để chờ module được tải và `async` cho hàm cha.
        const module = await import(chartPath);

        // 6. Gọi hàm render của biểu đồ nếu nó được export mặc định
        // Mỗi file biểu đồ dự kiến sẽ export default một hàm render
        if (module.default && typeof module.default === 'function') {
            // Truyền selector của vùng biểu đồ, đường dẫn dữ liệu và selector của vùng chú thích
            module.default("#chartArea", dataPath, "#legendArea");
        } else {
            console.error(`Module ${chartFileName} does not export a default render function.`);
            chartArea.text("Lỗi: Không tìm thấy hàm render biểu đồ trong file này.");
        }
    } catch (error) {
        console.error(`Error loading chart module ${chartFileName}:`, error);
        chartArea.html(`<p style="color: red;">Không thể tải biểu đồ: ${chartTitle}. Vui lòng kiểm tra console để biết chi tiết lỗi.</p>`);
    }
};

// 7. Tải biểu đồ mặc định khi trang web được load lần đầu
document.addEventListener('DOMContentLoaded', () => {
    // Tìm nút đầu tiên trong sidebar và kích hoạt nó
    const firstButton = document.querySelector('.sidebar .btn');
    if (firstButton) {
        // Lấy tên file từ thuộc tính onclick của nút
        const onclickAttr = firstButton.getAttribute('onclick');
        // Sử dụng regex để trích xuất tên file JS từ chuỗi 'loadChart(this, 'file.js')'
        const match = onclickAttr.match(/'([^']+\.js)'/);
        if (match && match[1]) {
            const chartFileName = match[1];
            window.loadChart(firstButton, chartFileName);
        }
    }
});