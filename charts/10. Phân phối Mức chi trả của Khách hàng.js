// charts/9. Phân phối Lượt mua hàng.js
// LƯU Ý: Biểu đồ này được triển khai theo hình ảnh bạn cung cấp, đó là "Phân phối Mức chi trả của Khách hàng",
// chứ không phải "Phân phối Lượt mua hàng" như tên file Q9.

export default async function render(selector, dataPath, legendSelector) {
    // Kích thước và margins cho biểu đồ
    const margin = { top: 30, right: 30, bottom: 100, left: 80 }; // Tăng bottom margin cho nhãn trục X xoay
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

    // 3. Xử lý dữ liệu: Tính tổng chi tiêu của mỗi khách hàng và tạo bins
    // Bước 1: Tính tổng chi tiêu của mỗi khách hàng
    const customerSpendingMap = d3.rollup(rawData,
        v => d3.sum(v, d => +d['Thành tiền']), // Tổng 'Thành tiền' cho mỗi khách hàng
        d => d['Mã khách hàng'] // Nhóm theo 'Mã khách hàng'
    );

    // Chuyển Map thành mảng các giá trị chi tiêu
    const customerSpendingValues = Array.from(customerSpendingMap.values());

    // Bước 2: Định nghĩa bins cho histogram
    const binSize = 50000; // 50,000 VND, như trên trục X của ảnh Tableau
    const minSpending = 0;
    // Tìm maxSpending thực tế từ dữ liệu, sau đó làm tròn lên bội số của binSize
    const maxSpendingRaw = d3.max(customerSpendingValues);
    const maxSpending = Math.ceil(maxSpendingRaw / binSize) * binSize;

    // Tạo các ngưỡng (thresholds) cho bins
    const thresholds = d3.range(minSpending, maxSpending + binSize, binSize); // 0, 50K, 100K, ...

    // Khởi tạo histogram generator
    const histogram = d3.histogram()
        .value(d => d) // Giá trị là tổng chi tiêu của khách hàng
        .domain([minSpending, maxSpending]) // Phạm vi dữ liệu
        .thresholds(thresholds); // Sử dụng các ngưỡng đã định

    // Tính toán bins
    const bins = histogram(customerSpendingValues);

    // Lọc bỏ các bin rỗng nếu muốn, hoặc giữ lại để đảm bảo domain X scale liên tục
    // Dựa trên ảnh Tableau, các bin rỗng vẫn có nhãn trên trục X.
    // Chúng ta cần đảm bảo các bin labels đầy đủ từ 0K đến max.
    
    // Chuẩn bị nhãn trục X
    const xLabels = thresholds.map(t => {
        if (t === 0) return "0K";
        if (t % 1000000 === 0) return `${t / 1000000}M`; // Cho triệu
        return `${t / 1000}K`; // Cho nghìn
    });
    // Loại bỏ nhãn cuối cùng vì d3.range(min, max, step) bao gồm max,
    // nhưng nhãn cho một bin thường là điểm bắt đầu của bin đó.
    xLabels.pop();


    // 4. Định nghĩa Scales (tỷ lệ)
    // Scale cho trục X (bins chi tiêu)
    const x = d3.scaleBand()
        .domain(xLabels) // Domain là các nhãn bin
        .range([0, width])
        .padding(0.1);

    // Scale cho trục Y (số lượng khách hàng)
    const y = d3.scaleLinear()
        .domain([0, d3.max(bins, d => d.length) * 1.1]) // Lấy max từ .length của mỗi bin
        .range([height, 0]);

    // Màu sắc các cột (màu xanh Tableau)
    const barColor = "#4C78A8";

    // 5. Vẽ trục X
    svg.append("g")
        .attr("class", "x-axis axis")
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(x)
            .tickSizeOuter(0)
            .tickValues(x.domain().filter((d,i) => i % 1 === 0)) // Hiển thị tất cả nhãn
        )
        .selectAll("text") // Chọn các nhãn trục X
        .attr("transform", "rotate(-65)") // Xoay nhãn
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
        .text("Mức chi trả");

    // 6. Vẽ trục Y
    svg.append("g")
        .attr("class", "y-axis axis")
        .call(d3.axisLeft(y)
              .tickSizeOuter(0)
              .tickSizeInner(-width) // Thêm grid lines ngang
              .tickFormat(d3.format(".0s")) // Định dạng đơn giản (ví dụ: 100, 200, 1K, ...)
              );

    // Thêm nhãn cho trục Y
    svg.append("text")
        .attr("class", "y-axis-label")
        .attr("transform", "rotate(-90)")
        .attr("y", -margin.left + 15)
        .attr("x", -height / 2)
        .attr("text-anchor", "middle")
        .attr("fill", "black")
        .text("Số Khách Hàng");

    // 7. Tạo Tooltip
    const tooltip = d3.select("body").select(".d3-tooltip");

    // 8. Vẽ các cột biểu đồ
    svg.selectAll(".bar")
        .data(bins)
        .enter()
        .append("rect")
        .attr("class", "bar")
        .attr("x", d => x(xLabels[Math.floor(d.x0 / binSize)])) // Lấy nhãn X tương ứng với bin.x0
        .attr("y", d => y(d.length))
        .attr("width", x.bandwidth())
        .attr("height", d => height - y(d.length))
        .attr("fill", barColor)
        .on("mouseover", function(event, d) {
            d3.select(this).attr("opacity", 0.7);
            tooltip.transition().duration(200).style("opacity", .9);
            // Định dạng cho tooltip
            const minBin = d3.format(",.0f")(d.x0);
            const maxBin = d3.format(",.0f")(d.x1 - 1); // Trừ 1 để hiển thị "đến 50,000" thay vì "đến 50,001"
            tooltip.html(`
                <b>Đã chi tiêu:</b> Từ ${minBin} đến ${maxBin} VND<br>
                <b>Số lượng KH:</b> ${d3.format(",.0f")(d.length)}
            `)
            .style("left", (event.pageX + 10) + "px")
            .style("top", (event.pageY - 28) + "px");
        })
        .on("mouseout", function(event, d) {
            d3.select(this).attr("opacity", 1);
            tooltip.transition().duration(500).style("opacity", 0);
        });
    
    // 9. Cập nhật chú thích (legend)
    d3.select(legendSelector).html(`
        <h3>Chú thích</h3>
        <p>Biểu đồ hiển thị sự phân phối <strong>Mức chi trả của Khách hàng</strong>.</p>
        <p>Mỗi cột biểu thị số lượng khách hàng đã chi tiêu trong một khoảng tiền nhất định (50.000 VND).</p>
        <p>Trục X hiển thị các khoảng chi tiêu, trục Y hiển thị số lượng khách hàng.</p>
    `);
}