package com.mc.mc_ims.entity;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import com.fasterxml.jackson.annotation.JsonBackReference;

@Data
@Entity
@Table(name = "invoice_items",
       indexes = @Index(name = "idx_bill_no", columnList = "bill_no"))
public class InvoiceItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** The product this line was sold from — used to decrement stock on sale. */
    @Column(name = "product_id", length = 50)
    private String productId;

    @Column(nullable = false, length = 150)
    private String description;

    @Column(name = "bill_on", nullable = false, length = 50)
    private String billOn;

    @Column(length = 50)
    private String color;

    @Column(length = 20)
    private String discount;

    @Column(name = "applied_on", length = 50)
    private String appliedOn;

    /**
     * The actual/selling price this line was priced FROM, per the Applied On
     * choice — i.e. the price before any discount.
     *
     * Nullable on purpose: bills created before this column existed have no
     * value, so {@link #getDisplayBasePrice()} reconstructs it for them.
     * Never read the product's current price instead — product prices change,
     * and a reprinted bill must show what was charged on the day.
     */
    @Column(name = "base_price", precision = 12, scale = 2)
    private BigDecimal basePrice;

    /** Unit price actually charged, after the discount. */
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal price;

    @Column(nullable = false)
    private Integer quantity;

    @Column(name = "total_price", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalPrice;
    
    /**
     * Running count of how many units of this line item have been returned.
     * Starts at 0. When returnedQuantity == quantity, the line is fully returned.
     * Allows partial returns.
     */
    @Column(name = "returned_quantity", nullable = false, columnDefinition = "INT DEFAULT 0")
    private Integer returnedQuantity = 0;

    @JsonBackReference
    @ManyToOne
    @JoinColumn(name = "bill_no")
    private Invoice invoice;

    /**
     * Base price for display, reconstructing it for bills written before the
     * base_price column existed.
     *
     *   "0%" / General  -> nothing was taken off, so base == price
     *   "20%"           -> price is 80% of base, so base = price / 0.8
     *   "₹200.00"       -> base = price + 200
     *
     * Anything unrecognised falls back to the charged price rather than
     * guessing — a wrong number on a bill is worse than a duplicated one.
     */
    @jakarta.persistence.Transient
    @com.fasterxml.jackson.annotation.JsonProperty("displayBasePrice")
    public BigDecimal getDisplayBasePrice() {
        if (basePrice != null) return basePrice;
        if (price == null) return null;

        String d = discount == null ? "" : discount.trim();
        try {
            if (d.startsWith("₹")) {
                return price.add(new BigDecimal(d.substring(1).trim()));
            }
            if (d.endsWith("%")) {
                BigDecimal pct = new BigDecimal(d.substring(0, d.length() - 1).trim());
                if (pct.signum() == 0) return price;
                if (pct.compareTo(new BigDecimal("100")) >= 0) return price;   // cannot invert
                BigDecimal factor = BigDecimal.ONE.subtract(
                        pct.divide(new BigDecimal("100"), 6, java.math.RoundingMode.HALF_UP));
                return price.divide(factor, 2, java.math.RoundingMode.HALF_UP);
            }
        } catch (NumberFormatException | ArithmeticException ignored) {
            // fall through
        }
        return price;
    }
}