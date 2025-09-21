// charts/5. Doanh số bán hàng trung bình theo Ngày trong tháng.js

export default async function render(selector, dataPath, legendSelector) {
    // Kích thước và margins cho biểu đồ
    const margin = { top: 30, right: 30, bottom: 80, left: 80 }; // Điều chỉnh margins
    const width = 1100 - margin.left - margin.right;
    const height = 600 - margin.top - margin.bottom;

    // 1. Tạo SVG container
    d3.select(selector).selectAll("*").remove(); // Xóa mọi SVG cũ
    const svg = d3.select(selector)
        .append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.top + margin.bottom)
        .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);

    // 2. Tải dữ liệu CSV
    const rawData = await d3.csv(dataPath);

    // 3. Xử lý dữ liệu: Tính doanh số trung bình theo Ngày trong tháng
    // Bước 1: Group theo ngày duy nhất (YYYY-MM-DD) để có tổng sales và count cho mỗi ngày thực tế
    const dailyAggregatedData = d3.rollup(rawData,
        v => ({
            totalSales: d3.sum(v, d => +d['Thành tiền']),
            orderCount: new Set(v.map(d => d['Mã đơn hàng'])).size // Số lượng đơn hàng duy nhất trong ngày
        }),
        d => d3.timeFormat("%Y-%m-%d")(new Date(d['Thời gian tạo đơn']))
    );

    // Bước 2: Chuyển đổi sang định dạng có thể dễ dàng lấy dayOfMonth
    const dailyDataWithDayOfMonth = Array.from(dailyAggregatedData, ([dateStr, data]) => {
        const date = new Date(dateStr);
        return {
            dayOfMonth: date.getDate(), // 1-31
            totalSales: data.totalSales,
            orderCount: data.orderCount
        };
    });

    // Bước 3: Group theo ngày trong tháng (1-31) và tính trung bình
    const avgSalesByDayOfMonth = d3.rollup(dailyDataWithDayOfMonth,
        v => ({
            avgSales: d3.mean(v, d => d.totalSales),
            avgOrderCount: d3.mean(v, d => d.orderCount)
        }),
        d => d.dayOfMonth
    );

    let chartData = Array.from(avgSalesByDayOfMonth, ([dayOfMonth, data]) => ({
        day: dayOfMonth,
        avgSales: data.avgSales,
        avgOrderCount: data.avgOrderCount
    }));

    // Sắp xếp dữ liệu theo ngày trong tháng (1, 2, ..., 31)
    chartData.sort((a, b) => a.day - b.day);

    // Tạo mảng các nhãn cho trục X (Ngày 01, Ngày 02, ...)
    const dayLabels = Array.from({ length: 31 }, (_, i) => `Ngày ${String(i + 1).padStart(2, '0')}`);

    // Để đảm bảo tất cả 31 ngày đều có trong domain của x-scale, kể cả khi không có dữ liệu
    // Nếu có ngày thiếu dữ liệu, cột đó sẽ không hiện.
    // Hoặc có thể thêm các đối tượng với sales=0 cho các ngày thiếu nếu muốn cột luôn hiện
    // Ở đây, chúng ta chỉ map các ngày có dữ liệu lên domain đầy đủ.
    const actualDaysInData = chartData.map(d => `Ngày ${String(d.day).padStart(2, '0')}`);

    // 4. Định nghĩa Scales (tỷ lệ)
    // Scale cho trục X (ngày trong tháng)
    const x = d3.scaleBand()
        .domain(dayLabels) // Domain đầy đủ từ Ngày 01 đến Ngày 31
        .range([0, width])
        .padding(0.1); // Điều chỉnh padding cho 31 cột

    // Scale cho trục Y (doanh số trung bình)
    const y = d3.scaleLinear()
        .domain([0, d3.max(chartData, d => d.avgSales) * 1.1]) // Thêm 10% cho khoảng trống
        .range([height, 0]);

    // Scale màu cho các cột
    // Lấy các màu trực tiếp từ hình ảnh Tableau để có độ chính xác cao nhất
    // Sẽ cần một danh sách màu đủ dài cho 31 ngày. D3 có các scheme màu rộng.
    // Hoặc chọn một số màu chính và lặp lại nếu số ngày > số màu.
    // Dựa trên hình ảnh, nó có vẻ là một dải màu rộng, không lặp lại nhiều.
    const customColors = [
        "#87CEEB", "#F4A460", "#90EE90", "#DAA520", "#5F9EA0", "#CD5C5C", "#E67F8D", "#8B4513", "#D2B48C", "#C8A2C8",
        "#FFC0CB", "#A9A9A9", "#BC8F8F", "#FFD700", "#48D1CC", "#B0E0E6", "#FFA07A", "#20B2AA", "#778899", "#E3CFBB",
        "#E0FFFF", "#DDA0DD", "#FFE4C4", "#BDB76B", "#8FBC8F", "#AFEEEE", "#DB7093", "#ADD8E6", "#98FB98", "#D8BFD8",
        "#F08080"
    ];
    const colorScale = d3.scaleOrdinal()
        .domain(dayLabels)
        .range(customColors.slice(0, dayLabels.length));

    // 5. Vẽ trục X
    svg.append("g")
        .attr("class", "x-axis axis")
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(x)
            .tickSizeOuter(0) // Bỏ tick ở hai đầu
        )
        .selectAll("text") // Chọn các nhãn trục X
        .attr("transform", "rotate(-45)") // Xoay nhãn
        .style("text-anchor", "end") // Căn chỉnh lại điểm neo
        .attr("dx", "-.8em") // Điều chỉnh vị trí sau khi xoay
        .attr("dy", ".15em");
    
    // Thêm nhãn cho trục X
    svg.append("text")
        .attr("class", "x-axis-label")
        .attr("x", width / 2)
        .attr("y", height + margin.bottom - 10) // Điều chỉnh vị trí nhãn X
        .attr("text-anchor", "middle")
        .attr("fill", "black")
        .text("Ngày trong tháng");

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
        .attr("y", -margin.left + 15)
        .attr("x", -height / 2)
        .attr("text-anchor", "middle")
        .attr("fill", "black")
        .text("Doanh số trung bình (VND)");

    // Helper function để định dạng doanh số cho label và tooltip (X tr)
    function formatSalesForLabel(value) {
        if (value >= 1_000_000) return d3.format(".1f")(value / 1_000_000) + " tr";
        return d3.format(",.0f")(value) + " VND";
    }
    // Helper function cho tooltip đầy đủ
    function formatSalesForTooltip(value) {
        if (value >= 1_000_000) return d3.format(",.1f")(value / 1_000_000) + " triệu VND";
        return d3.format(",.0f")(value) + " VND";
    }

    // 7. Tạo Tooltip
    const tooltip = d3.select("body").select(".d3-tooltip");

    // 8. Vẽ các cột biểu đồ
    svg.selectAll(".bar")
        .data(chartData, d => d.day) // Key function để cập nhật hiệu quả nếu dữ liệu thay đổi
        .enter()
        .append("rect")
        .attr("class", "bar")
        .attr("x", d => x(`Ngày ${String(d.day).padStart(2, '0')}`))
        .attr("y", d => y(d.avgSales))
        .attr("width", x.bandwidth())
        .attr("height", d => height - y(d.avgSales))
        .attr("fill", d => colorScale(`Ngày ${String(d.day).padStart(2, '0')}`))
        .on("mouseover", function(event, d) {
            d3.select(this).attr("opacity", 0.7);
            tooltip.transition().duration(200).style("opacity", .9);
            tooltip.html(`
                <b>Ngày:</b> ${String(d.day).padStart(2, '0')}<br>
                <b>Doanh số bán TB:</b> ${formatSalesForTooltip(d.avgSales)}<br>
                <b>Số lượng bán TB:</b> ${d3.format(",.0f")(d.avgOrderCount)} SKUs
            `)
            .style("left", (event.pageX + 10) + "px")
            .style("top", (event.pageY - 28) + "px");
        })
        .on("mouseout", function(event, d) {
            d3.select(this).attr("opacity", 1);
            tooltip.transition().duration(500).style("opacity", 0);
        });

    // 9. Thêm giá trị lên các cột
    svg.selectAll(".bar-label")
        .data(chartData, d => d.day)
        .enter()
        .append("text")
        .attr("class", "bar-label")
        .attr("x", d => x(`Ngày ${String(d.day).padStart(2, '0')}`) + x.bandwidth() / 2)
        .attr("y", d => y(d.avgSales) - 5)
        .attr("text-anchor", "middle")
        .text(d => formatSalesForLabel(d.avgSales))
        .attr("font-size", "11px")
        .attr("fill", "#333");
}