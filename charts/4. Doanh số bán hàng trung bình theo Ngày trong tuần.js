// charts/4. Doanh số bán hàng trung bình theo Ngày trong tuần.js

export default async function render(selector, dataPath, legendSelector) {
    // Kích thước và margins cho biểu đồ
    const margin = { top: 30, right: 50, bottom: 80, left: 80 }; // Điều chỉnh margins
    const width = 1100 - margin.left - margin.right;
    const height = 600 - margin.top - margin.bottom;

    // 1. Tạo SVG container
    const svg = d3.select(selector)
        .append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.top + margin.bottom)
        .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);

    // 2. Tải dữ liệu CSV
    const rawData = await d3.csv(dataPath);

    // 3. Xử lý dữ liệu: Tính doanh số trung bình theo Ngày trong tuần
    // Dữ liệu ban đầu có cột 'Thời gian tạo đơn'.
    // `getDay()` trả về 0 (Chủ Nhật) đến 6 (Thứ Bảy).
    // Chúng ta sẽ ánh xạ lại để Thứ Hai là 0, Chủ Nhật là 6.
    const dayOfWeekMap = {
        0: 'Chủ Nhật',
        1: 'Thứ Hai',
        2: 'Thứ Ba',
        3: 'Thứ Tư',
        4: 'Thứ Năm',
        5: 'Thứ Sáu',
        6: 'Thứ Bảy'
    };

    // Chuỗi ngày trong tuần theo thứ tự mong muốn
    const orderedDays = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];

    // Grouping transactions by actual day of week (date part only)
    const transactionsByDay = d3.rollup(rawData,
        v => v, // Giữ nguyên các giao dịch
        d => {
            const date = new Date(d['Thời gian tạo đơn']);
            return d3.timeFormat("%Y-%m-%d")(date); // Chuỗi ngày duy nhất (YYYY-MM-DD)
        }
    );

    // Tính tổng doanh số và số lượng giao dịch cho mỗi ngày duy nhất
    const dailyData = Array.from(transactionsByDay, ([dateStr, transactions]) => {
        const date = new Date(dateStr);
        return {
            date: date,
            dayOfWeek: date.getDay(), // 0-6
            totalSales: d3.sum(transactions, d => +d['Thành tiền']),
            orderCount: new Set(transactions.map(d => d['Mã đơn hàng'])).size // Số lượng đơn hàng duy nhất trong ngày
        };
    });

    // Tính doanh số trung bình, số lượng đơn hàng trung bình cho mỗi ngày trong tuần
    const avgSalesByDayOfWeek = d3.rollup(dailyData,
        v => ({
            avgSales: d3.mean(v, d => d.totalSales),
            avgOrderCount: d3.mean(v, d => d.orderCount),
            // Để tính số ngày thực tế trong tuần, chúng ta có thể đếm số lượng các ngày duy nhất
            // Đây là một cách để có số liệu chính xác hơn cho tooltip
            actualDaysCount: v.length 
        }),
        d => dayOfWeekMap[d.dayOfWeek]
    );

    let chartData = Array.from(avgSalesByDayOfWeek, ([dayName, data]) => ({
        day: dayName,
        avgSales: data.avgSales,
        avgOrderCount: data.avgOrderCount
    }));

    // Sắp xếp dữ liệu theo thứ tự các ngày trong tuần mong muốn
    chartData.sort((a, b) => orderedDays.indexOf(a.day) - orderedDays.indexOf(b.day));

    // 4. Định nghĩa Scales (tỷ lệ)
    // Scale cho trục X (ngày trong tuần)
    const x = d3.scaleBand()
        .domain(orderedDays) // Đảm bảo thứ tự theo `orderedDays`
        .range([0, width])
        .padding(0.2);

    // Scale cho trục Y (doanh số trung bình)
    const y = d3.scaleLinear()
        .domain([0, d3.max(chartData, d => d.avgSales) * 1.05]) // Thêm 5% cho khoảng trống
        .range([height, 0]);

    // Scale màu cho các cột
    // Lấy các màu trực tiếp từ hình ảnh Tableau để có độ chính xác cao nhất
    const colors = [
        "#4C78A8", // Thứ Hai (Blue)
        "#F58518", // Thứ Ba (Orange)
        "#E45756", // Thứ Tư (Red)
        "#72B7B2", // Thứ Năm (Teal)
        "#54A24B", // Thứ Sáu (Green)
        "#ECA62A", // Thứ Bảy (Yellow)
        "#A878B3"  // Chủ Nhật (Purple)
    ];

    const colorScale = d3.scaleOrdinal()
        .domain(orderedDays)
        .range(colors);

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
        .text("Ngày trong tuần");

    // 6. Vẽ trục Y
    svg.append("g")
        .attr("class", "y-axis axis")
        .call(d3.axisLeft(y)
              .tickSizeOuter(0)
              .tickSizeInner(-width) // Thêm grid lines ngang
              .tickFormat(d => {
                  if (d === 0) return "0M";
                  // Định dạng hiển thị như Tableau (ví dụ: 1M, 2M, 3M, ...)
                  // Có vẻ như Tableau dùng định dạng số nguyên lớn hơn 1 triệu, và chỉ M cho triệu.
                  if (d >= 1000000) return d3.format(".0s")(d).replace("G", "B"); // Format như 1M, 2M, 1B
                  return d3.format(".0s")(d); // Format các giá trị nhỏ hơn
              }));

    // Thêm nhãn cho trục Y
    svg.append("text")
        .attr("class", "y-axis-label")
        .attr("transform", "rotate(-90)")
        .attr("y", -margin.left + 15) // Điều chỉnh vị trí
        .attr("x", -height / 2)
        .attr("text-anchor", "middle")
        .attr("fill", "black")
        .text("Avg. [Fixed] Doanh số Theo Ngày"); // Sử dụng nhãn giống Tableau

    // Helper function để định dạng doanh số cho label và tooltip
    function formatSalesValue(value) {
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
        .attr("x", d => x(d.day))
        .attr("y", d => y(d.avgSales))
        .attr("width", x.bandwidth())
        .attr("height", d => height - y(d.avgSales))
        .attr("fill", d => colorScale(d.day))
        .on("mouseover", function(event, d) {
            d3.select(this).attr("opacity", 0.7); // Làm mờ cột khi hover
            tooltip.transition().duration(200).style("opacity", .9);
            tooltip.html(`
                <b>Ngày:</b> ${d.day}<br>
                <b>Doanh số trung bình:</b> ${formatSalesValue(d.avgSales)}<br>
                <b>Số lượng đơn hàng trung bình:</b> ${d3.format(",.0f")(d.avgOrderCount)}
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
        .attr("x", d => x(d.day) + x.bandwidth() / 2) // Căn giữa cột
        .attr("y", d => y(d.avgSales) - 5) // Đặt trên cột một chút
        .attr("text-anchor", "middle")
        .text(d => formatSalesValue(d.avgSales))
        .attr("font-size", "11px")
        .attr("fill", "#333");
}