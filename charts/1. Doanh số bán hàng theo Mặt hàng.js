// charts/1. Doanh số bán hàng theo Mặt hàng.js

export default async function render(selector, dataPath, legendSelector) {
    // Kích thước biểu đồ và margins
    const margin = { top: 30, right: 100, bottom: 60, left: 200 }; // Điều chỉnh margins
    const width = 1100 - margin.left - margin.right;
    const height = 550 - margin.top - margin.bottom;

    // Xóa mọi SVG hoặc nội dung cũ trong vùng biểu đồ để tránh chồng lấn khi tải lại
    d3.select(selector).selectAll("*").remove();

    // 1. Tạo SVG container
    const svg = d3.select(selector)
        .append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.top + margin.bottom)
        .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);

    // 2. Tạo tooltip div (global cho hàm biểu đồ này)
    // D3 tooltip riêng để tránh xung đột với tooltip của các nút bên sidebar
    const tooltip = d3.select("body").append("div")
        .attr("class", "d3-tooltip") // Sử dụng class riêng
        .style("opacity", 0); // Mặc định ẩn

    // 3. Tải dữ liệu CSV
    const rawData = await d3.csv(dataPath);

    // 4. Xử lý dữ liệu: Tính tổng doanh số, số lượng, và nhóm hàng theo Mặt hàng
    const groupedData = d3.rollup(rawData,
        v => {
            // Lấy thông tin nhóm hàng và mã mặt hàng từ dòng đầu tiên
            // (giả định Mã nhóm hàng và Tên nhóm hàng nhất quán cho một mặt hàng)
            const firstRow = v[0]; 
            return {
                totalSales: d3.sum(v, d => +d['Thành tiền']),
                totalQuantity: d3.sum(v, d => +d['SL']),
                productGroupCode: firstRow['Mã nhóm hàng'],
                productGroupName: firstRow['Tên nhóm hàng'],
                productCode: firstRow['Mã mặt hàng']
            };
        },
        d => d['Tên mặt hàng'] // Nhóm theo 'Tên mặt hàng'
    );

    // Chuyển Map thành mảng các đối tượng
    let chartData = Array.from(groupedData, ([itemName, values]) => ({
        item: itemName,
        itemCode: values.productCode,
        sales: values.totalSales,
        quantity: values.totalQuantity,
        groupCode: values.productGroupCode,
        groupName: values.productGroupName
    }));

    // Sắp xếp dữ liệu giảm dần theo doanh số
    chartData.sort((a, b) => b.sales - a.sales);

    // Dựa vào hình ảnh, có vẻ như hiển thị khoảng 15-20 mặt hàng, lấy top 20 nếu có nhiều
    const displayItems = chartData;

    // 5. Định nghĩa Color Scale dựa trên hình ảnh Tableau (dùng màu hex cụ thể)
    const productGroups = Array.from(new Set(displayItems.map(d => d.groupName)));
    const colorScheme = {
        "Bột": "#1f77b4",          // Blue
        "Set trà": "#ff7f0e",      // Orange
        "Trà hoa": "#d62728",      // Red
        "Trà mix": "#17becf",      // Teal/Light Blue
        "Trà củ, quả sấy": "#2ca02c", // Green
        // Thêm màu cho các nhóm hàng khác nếu có, hoặc dùng màu mặc định
    };

    const color = d3.scaleOrdinal()
        .domain(productGroups)
        .range(productGroups.map(group => colorScheme[group] || "#999999")); // Fallback color

    // 6. Định nghĩa Scales (tỷ lệ)
    // Scale cho trục X (doanh số)
    const x = d3.scaleLinear()
        .domain([0, d3.max(displayItems, d => d.sales) * 1.05]) // Thêm 5% cho khoảng trống
        .range([0, width]);

    // Scale cho trục Y (mặt hàng)
    // Nhãn trục Y: "[Mã mặt hàng] Tên mặt hàng"
    const yLabels = displayItems.map(d => `[${d.itemCode}] ${d.item}`);
    const y = d3.scaleBand()
        .domain(yLabels)
        .range([0, height])
        .padding(0.1); // Khoảng cách giữa các cột

    // 7. Vẽ trục X
    svg.append("g")
        .attr("class", "x-axis")
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(x)
              .tickSizeOuter(0)       // Bỏ tick ở hai đầu trục
              .tickSizeInner(-height) // Thêm grid lines dọc
              .ticks(null, "s")       // Sử dụng định dạng SI prefix (ví dụ: 50M, 100M)
              .tickFormat(d => {
                  if (d === 0) return "0M";
                  return d3.format(".0s")(d); // Định dạng "50M", "100M", "1G"
              })
        );
    
    // Thêm nhãn cho trục X
svg.append("text")
    .attr("class", "x-axis-label")
    .attr("x", width / 2)
    .attr("y", height + 5 + margin.bottom/2)
    .attr("text-anchor", "middle")
    .style("font-size", "14px")
    .style("font-weight", "bold")
    .style("fill", "#333")
    .text("Tổng Doanh số bán hàng (VND)");


    // 8. Vẽ trục Y
    svg.append("g")
        .attr("class", "y-axis")
        .call(d3.axisLeft(y));

    // 9. Vẽ các cột biểu đồ
    svg.selectAll(".bar")
        .data(displayItems)
        .enter()
        .append("rect")
        .attr("class", "bar")
        .attr("x", 0)
        .attr("y", d => y(`[${d.itemCode}] ${d.item}`))
        .attr("width", d => x(d.sales))
        .attr("height", y.bandwidth())
        .attr("fill", d => color(d.groupName))
        .on("mouseover", function(event, d) {
            d3.select(this).attr("opacity", 0.7); // Làm mờ thanh khi hover
            tooltip.transition().duration(200).style("opacity", .9);
            tooltip.html(`
                <b>Mặt hàng:</b> [${d.itemCode}] ${d.item}<br/>
                <b>Nhóm hàng:</b> [${d.groupCode}] ${d.groupName}<br/>
                <b>Doanh số bán:</b> ${d3.format(",.0f")(d.sales)} VND<br/>
                <b>Số lượng bán:</b> ${d3.format(",.0f")(d.quantity)} SKU
            `)
            .style("left", (event.pageX + 10) + "px")
            .style("top", (event.pageY - 28) + "px");
        })
        .on("mouseout", function(event, d) {
            d3.select(this).attr("opacity", 1); // Khôi phục độ mờ thanh
            tooltip.transition().duration(500).style("opacity", 0);
        });

    // 10. Thêm giá trị lên các cột
    svg.selectAll(".bar-label")
        .data(displayItems)
        .enter()
        .append("text")
        .attr("class", "bar-label")
        .attr("x", d => x(d.sales) + 5) // Đặt sau cột một chút
        .attr("y", d => y(`[${d.itemCode}] ${d.item}`) + y.bandwidth() / 2 + 3) // Căn giữa theo chiều dọc
        .text(d => {
            const salesValue = d.sales;
            if (salesValue >= 1000000000) return d3.format(",.0f")(salesValue / 1000000000) + " tỷ VND";
            if (salesValue >= 1000000) return d3.format(",.0f")(salesValue / 1000000) + " triệu VND";
            return d3.format(",.0f")(salesValue) + " VND";
        }) // Định dạng số như Tableau (ví dụ: "433 triệu VND")
        .attr("font-size", "10px")
        .attr("fill", "black");

    // 11. Cập nhật chú thích (legend)
    const legendContainer = d3.select(legendSelector);
    legendContainer.html("<h3>Nhóm hàng</h3>"); // Xóa chú thích cũ và thêm tiêu đề
    const uniqueItemGroups = Array.from(
    d3.group(chartData, d => d.groupCode),
    ([code, values]) => ({
        code: code,
        name: values[0].groupName
    })).sort((a,b) => a.code.localeCompare(b.code));

    const legendItems = legendContainer.selectAll(".legend-item")
        .data(uniqueItemGroups)
        .enter()
        .append("div")
        .attr("class", "legend-item")
        .style("display", "flex")
        .style("align-items", "center")
        .style("margin-bottom", "5px");

    legendItems.append("span")
        .style("width", "20px")
        .style("height", "12px")
        .style("background-color", d => color(d.name))
        .style("margin-right", "8px");

    legendItems.append("span")
        .text(d => `[${d.code}] ${d.name}`)
        .style("font-size", "12px");
}