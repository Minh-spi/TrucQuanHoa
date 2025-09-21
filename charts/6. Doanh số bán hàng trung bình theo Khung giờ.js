// charts/6. Doanh số bán hàng trung bình theo Khung giờ.js

export default async function render(selector, dataPath, legendSelector) {
    // Kích thước và margins cho biểu đồ
    const margin = { top: 30, right: 50, bottom: 80, left: 80 }; // Điều chỉnh margins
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

    // 3. Xử lý dữ liệu: Tính doanh số trung bình theo Khung giờ
    // Bước 1: Group theo ngày duy nhất (YYYY-MM-DD) và giờ để có tổng sales và count cho mỗi giờ thực tế của mỗi ngày
    const dailyHourlyAggregatedData = d3.rollup(rawData,
        v => ({
            totalSales: d3.sum(v, d => +d['Thành tiền']),
            orderCount: new Set(v.map(d => d['Mã đơn hàng'])).size // Số lượng đơn hàng duy nhất trong giờ
        }),
        d => {
            const date = new Date(d['Thời gian tạo đơn']);
            const hour = date.getHours(); // Lấy giờ (0-23)
            return `${d3.timeFormat("%Y-%m-%d")(date)}-${String(hour).padStart(2, '0')}`; // VD: "2022-01-01-08"
        }
    );

    // Bước 2: Chuyển đổi sang định dạng có thể dễ dàng lấy hourSlot
    const hourlyDataWithSlot = Array.from(dailyHourlyAggregatedData, ([key, data]) => {
        const hour = parseInt(key.split('-')[3]);
        // Tạo khung giờ như 08:00-08:59
        const hourSlot = `${String(hour).padStart(2, '0')}:00-${String(hour).padStart(2, '0')}:59`;
        return {
            hourSlot: hourSlot,
            totalSales: data.totalSales,
            orderCount: data.orderCount,
            actualHour: hour // Giữ lại giờ số để sắp xếp
        };
    });

    // Bước 3: Group theo khung giờ (ví dụ: 08:00-08:59) và tính trung bình
    const avgSalesByHourSlot = d3.rollup(hourlyDataWithSlot,
        v => ({
            avgSales: d3.mean(v, d => d.totalSales),
            avgOrderCount: d3.mean(v, d => d.orderCount),
            actualHour: v[0].actualHour // Lấy giờ thực tế để sắp xếp sau
        }),
        d => d.hourSlot
    );

    let chartData = Array.from(avgSalesByHourSlot, ([hourSlot, data]) => ({
        hourSlot: hourSlot,
        avgSales: data.avgSales,
        avgOrderCount: data.avgOrderCount,
        actualHour: data.actualHour
    }));

    // Sắp xếp dữ liệu theo giờ thực tế
    chartData.sort((a, b) => a.actualHour - b.actualHour);

    // Các khung giờ có trong dữ liệu (và đã được sắp xếp)
    const orderedHourSlots = chartData.map(d => d.hourSlot);

    // 4. Định nghĩa Scales (tỷ lệ)
    // Scale cho trục X (khung giờ)
    const x = d3.scaleBand()
        .domain(orderedHourSlots)
        .range([0, width])
        .padding(0.1);

    // Scale cho trục Y (doanh số trung bình)
    const y = d3.scaleLinear()
        .domain([0, d3.max(chartData, d => d.avgSales) * 1.1]) // Thêm 10% cho khoảng trống
        .range([height, 0]);

    // Scale màu cho các cột
    // Lấy các màu trực tiếp từ hình ảnh Tableau để có độ chính xác cao nhất
    // Đây là một dải màu dài, cần các giá trị hex code cụ thể.
    const customColors = [
        "#4C78A8", "#8AD2E9", "#F58518", "#F7C89E", "#54A24B", "#90CC75", "#DAA520", "#ECCB4E", "#72B7B2", "#A2DEE1",
        "#E45756", "#F2A7A8", "#8B4513", "#C6B2B2", "#A878B3", "#D9A9CF", "#F08080", "#F8B7B7" // Thêm nếu có nhiều khung giờ hơn
    ];
    const colorScale = d3.scaleOrdinal()
        .domain(orderedHourSlots)
        .range(customColors.slice(0, orderedHourSlots.length));

    // 5. Vẽ trục X
    svg.append("g")
        .attr("class", "x-axis axis")
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(x)
            .tickSizeOuter(0)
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
        .attr("y", height + margin.bottom - 10)
        .attr("text-anchor", "middle")
        .attr("fill", "black")
        .text("Khung giờ");

    // 6. Vẽ trục Y
    svg.append("g")
        .attr("class", "y-axis axis")
        .call(d3.axisLeft(y)
              .tickSizeOuter(0)
              .tickSizeInner(-width)
              .tickFormat(d => {
                  if (d === 0) return "0K"; // Theo ảnh, bắt đầu từ 0K
                  return d3.format(".0s")(d).replace("M", "K"); // Định dạng K cho nghìn, loại bỏ M
              }));

    // Thêm nhãn cho trục Y
    svg.append("text")
        .attr("class", "y-axis-label")
        .attr("transform", "rotate(-90)")
        .attr("y", -margin.left + 15)
        .attr("x", -height / 2)
        .attr("text-anchor", "middle")
        .attr("fill", "black")
        .text("Avg. [Fixed] Doanh số Theo Ngày-Giờ"); // Sử dụng nhãn giống Tableau

    // Helper function để định dạng doanh số cho label và tooltip
    function formatSalesValue(value) {
        return d3.format(",.0f")(value) + " VND";
    }

    // 7. Tạo Tooltip
    const tooltip = d3.select("body").select(".d3-tooltip");

    // 8. Vẽ các cột biểu đồ
    svg.selectAll(".bar")
        .data(chartData, d => d.hourSlot)
        .enter()
        .append("rect")
        .attr("class", "bar")
        .attr("x", d => x(d.hourSlot))
        .attr("y", d => y(d.avgSales))
        .attr("width", x.bandwidth())
        .attr("height", d => height - y(d.avgSales))
        .attr("fill", d => colorScale(d.hourSlot))
        .on("mouseover", function(event, d) {
            d3.select(this).attr("opacity", 0.7);
            tooltip.transition().duration(200).style("opacity", .9);
            tooltip.html(`
                <b>Khung giờ:</b> ${d.hourSlot}<br>
                <b>Doanh số bán TB:</b> ${formatSalesValue(d.avgSales)}<br>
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
        .data(chartData, d => d.hourSlot)
        .enter()
        .append("text")
        .attr("class", "bar-label")
        .attr("x", d => x(d.hourSlot) + x.bandwidth() / 2)
        .attr("y", d => y(d.avgSales) - 5)
        .attr("text-anchor", "middle")
        .text(d => formatSalesValue(d.avgSales))
        .attr("font-size", "11px")
        .attr("fill", "#333");
}