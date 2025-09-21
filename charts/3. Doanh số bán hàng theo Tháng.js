// charts/3. Doanh số bán hàng theo Tháng.js

export default async function render(selector, dataPath, legendSelector) {
    // Kích thước và margins cho biểu đồ
    const margin = { top: 30, right: 50, bottom: 80, left: 80 }; // Điều chỉnh margins
    const width = 1100 - margin.left - margin.right; // Tùy chỉnh tổng chiều rộng
    const height = 600 - margin.top - margin.bottom; // Tùy chỉnh tổng chiều cao

    // 1. Tạo SVG container
    const svg = d3.select(selector)
        .append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.top + margin.bottom)
        .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);

    // 2. Tải dữ liệu CSV
    const rawData = await d3.csv(dataPath);

    // 3. Xử lý dữ liệu: Tính tổng doanh số và số lượng theo Tháng
    const salesByMonth = d3.rollup(rawData,
        v => ({
            totalSales: d3.sum(v, d => +d['Thành tiền']),
            totalQuantity: d3.sum(v, d => +d['SL'])
        }),
        d => new Date(d['Thời gian tạo đơn']).getMonth() + 1 // Lấy tháng (1-12)
    );

    let chartData = Array.from(salesByMonth, ([month, data]) => ({
        month: month,
        sales: data.totalSales,
        quantity: data.totalQuantity
    }));

    // Sắp xếp dữ liệu theo tháng (tăng dần)
    chartData.sort((a, b) => a.month - b.month);

    // Chuẩn bị nhãn tháng cho trục X
    const monthLabels = chartData.map(d => `Tháng ${d.month < 10 ? '0' + d.month : d.month}`);

    // 4. Định nghĩa Scales (tỷ lệ)
    // Scale cho trục X (tháng)
    const x = d3.scaleBand()
        .domain(monthLabels)
        .range([0, width])
        .padding(0.2); // Khoảng cách giữa các cột

    // Scale cho trục Y (doanh số)
    const y = d3.scaleLinear()
        .domain([0, d3.max(chartData, d => d.sales) * 1.05]) // Thêm 5% cho khoảng trống
        .range([height, 0]);

    // Scale màu cho các cột
    // Để màu sắc tương tự Tableau, chúng ta sẽ tạo một scale màu tuyến tính
    // hoặc một scale ordinal với các màu được chọn thủ công để có sự phân biệt rõ ràng
    // Dựa trên ảnh, có vẻ như Tableau đang dùng một dải màu liên tục hoặc được chọn cụ thể
    // Chúng ta có thể dùng d3.scaleSequential hoặc d3.scaleOrdinal với các màu cụ thể.
    // Dùng d3.interpolateMagma hoặc d3.interpolateViridis là một lựa chọn tốt cho dải màu,
    // hoặc tùy chỉnh các màu cụ thể như ví dụ dưới đây để gần giống ảnh hơn.
    const colors = [
        "#7d7d7d", // Tháng 01
        "#a3a3a3", // Tháng 02
        "#e07b91", // Tháng 03
        "#f7c5cc", // Tháng 04
        "#a27e99", // Tháng 05
        "#c799c0", // Tháng 06
        "#8f5e55", // Tháng 07
        "#c7a48e", // Tháng 08
        "#69b3a2", // Tháng 09
        "#87c9bc", // Tháng 10
        "#cf4e56", // Tháng 11
        "#f09e9e"  // Tháng 12
    ];

    const colorScale = d3.scaleOrdinal()
        .domain(monthLabels)
        .range(colors.slice(0, monthLabels.length)); // Sử dụng số lượng màu phù hợp

    // 5. Vẽ trục X
    svg.append("g")
        .attr("class", "x-axis axis")
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(x));
    
    // Thêm nhãn cho trục X
    svg.append("text")
        .attr("class", "x-axis-label")
        .attr("x", width / 2)
        .attr("y", height + margin.bottom / 2 + 10)
        .attr("text-anchor", "middle")
        .attr("fill", "black")
        .text("Tháng");

    // 6. Vẽ trục Y
    svg.append("g")
        .attr("class", "y-axis axis")
        .call(d3.axisLeft(y)
              .tickSizeOuter(0)
              .tickSizeInner(-width) // Thêm grid lines ngang
              .tickFormat(d => {
                  if (d === 0) return "0M";
                  let formatted = d3.format(".0s")(d);
                  if (formatted.endsWith("G")) return formatted.replace("G", "B");
                  return formatted;
              }));

    // Thêm nhãn cho trục Y
    svg.append("text")
        .attr("class", "y-axis-label")
        .attr("transform", "rotate(-90)")
        .attr("y", -margin.left + 15) // Điều chỉnh vị trí
        .attr("x", -height / 2)
        .attr("text-anchor", "middle")
        .attr("fill", "black")
        .text("Tổng Doanh số (VND)");

    // Helper function để định dạng doanh số cho label và tooltip
    function formatSales(value) {
        if (value >= 1_000_000_000) return d3.format(",.1f")(value / 1_000_000_000) + " tỷ VND";
        if (value >= 1_000_000) return d3.format(",.0f")(value / 1_000_000) + " triệu VND";
        return d3.format(",.0f")(value) + " VND";
    }

    // 7. Tạo Tooltip
    const tooltip = d3.select("body").select(".d3-tooltip");

    // 8. Vẽ các cột biểu đồ
    svg.selectAll(".bar")
        .data(chartData)
        .enter()
        .append("rect")
        .attr("class", "bar")
        .attr("x", d => x(`Tháng ${d.month < 10 ? '0' + d.month : d.month}`))
        .attr("y", d => y(d.sales))
        .attr("width", x.bandwidth())
        .attr("height", d => height - y(d.sales))
        .attr("fill", d => colorScale(`Tháng ${d.month < 10 ? '0' + d.month : d.month}`))
        .on("mouseover", function(event, d) {
            d3.select(this).attr("opacity", 0.7); // Làm mờ cột khi hover
            tooltip.transition().duration(200).style("opacity", .9);
            tooltip.html(`
                <b>Tháng:</b> ${d.month < 10 ? '0' + d.month : d.month}<br>
                <b>Doanh số bán:</b> ${formatSales(d.sales)}<br>
                <b>Số lượng bán:</b> ${d3.format(",.0f")(d.quantity)} SKUs
            `)
            .style("left", (event.pageX + 10) + "px")
            .style("top", (event.pageY - 28) + "px");
        })
        .on("mouseout", function(event, d) {
            d3.select(this).attr("opacity", 1); // Trở lại bình thường
            tooltip.transition().duration(500).style("opacity", 0);
        });

    // 9. Thêm giá trị lên các cột
    svg.selectAll(".bar-label")
        .data(chartData)
        .enter()
        .append("text")
        .attr("class", "bar-label")
        .attr("x", d => x(`Tháng ${d.month < 10 ? '0' + d.month : d.month}`) + x.bandwidth() / 2) // Căn giữa cột
        .attr("y", d => y(d.sales) - 5) // Đặt trên cột một chút
        .attr("text-anchor", "middle")
        .text(d => formatSales(d.sales))
        .attr("font-size", "11px")
        .attr("fill", "#333");
}