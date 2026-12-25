import { forwardRef } from 'react';
import { formatThaiDateLong } from '../../lib/formatters';
import { bahtText, formatAmount, lineTotal, quoteTotals, VAT_RATE } from '../../utils/quote';

const day = (iso) => (iso ? formatThaiDateLong(`${iso}T12:00:00`) : '-');

/** The printed quotation. Always black on white, whichever theme the app uses. */
const QuoteSheet = forwardRef(function QuoteSheet({ quote, company, seller }, ref) {
  const { name, profile } = company;
  const totals = quoteTotals(quote);
  const { customer } = quote;
  const rows = [
    ['รวมเป็นเงิน', totals.subtotal],
    totals.discount > 0 && ['ส่วนลด', -totals.discount],
    totals.discount > 0 && quote.vat === 'add' && ['ยอดหลังหักส่วนลด', totals.net],
    quote.vat === 'included' && ['ราคาก่อน VAT', totals.net],
    quote.vat !== 'none' && [`ภาษีมูลค่าเพิ่ม ${VAT_RATE}%`, totals.vat],
  ].filter(Boolean);

  return (
    <article ref={ref} className="quote-sheet">
      <header className="qs-head">
        <div className="qs-company">
          {profile.logo && <img src={profile.logo} alt="" className="qs-logo" />}
          <div>
            <p className="qs-name">{name || 'ชื่อบริษัทของคุณ'}</p>
            {profile.address && <p className="qs-pre">{profile.address}</p>}
            {profile.tax_id && <p>เลขประจำตัวผู้เสียภาษี {profile.tax_id}</p>}
            {(profile.phone || profile.email) && <p>{[profile.phone && `โทร ${profile.phone}`, profile.email].filter(Boolean).join('  ·  ')}</p>}
          </div>
        </div>
        <div className="qs-title">
          <h1>ใบเสนอราคา</h1>
          <p>QUOTATION</p>
        </div>
      </header>

      <section className="qs-meta">
        <div>
          <p className="qs-label">ลูกค้า</p>
          <p className="qs-strong">{customer.company}</p>
          {customer.address && <p className="qs-pre">{customer.address}</p>}
          {customer.tax_id && <p>เลขประจำตัวผู้เสียภาษี {customer.tax_id}</p>}
          {customer.contact && <p>เรียน {customer.contact}</p>}
          {(customer.phone || customer.email) && <p>{[customer.phone && `โทร ${customer.phone}`, customer.email].filter(Boolean).join('  ·  ')}</p>}
        </div>
        <dl>
          <dt>เลขที่</dt><dd>{quote.number}</dd>
          <dt>วันที่</dt><dd>{day(quote.date)}</dd>
          <dt>ยืนราคาถึง</dt><dd>{day(quote.valid_until)}</dd>
          {seller && <><dt>ผู้เสนอราคา</dt><dd>{seller}</dd></>}
        </dl>
      </section>

      <table className="qs-items">
        <thead>
          <tr><th className="qs-no">ลำดับ</th><th>รายการ</th><th className="qs-num">จำนวน</th><th className="qs-num">ราคาต่อหน่วย</th><th className="qs-num">จำนวนเงิน</th></tr>
        </thead>
        <tbody>
          {quote.items.map((item, i) => (
            <tr key={i}>
              <td className="qs-no">{i + 1}</td>
              <td className="qs-pre">{item.description}</td>
              <td className="qs-num">{Number(item.qty || 0).toLocaleString('en-US')} {item.unit}</td>
              <td className="qs-num">{formatAmount(item.price)}</td>
              <td className="qs-num">{formatAmount(lineTotal(item))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="qs-sum">
        <p className="qs-words">({bahtText(totals.total)})</p>
        <dl>
          {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{formatAmount(value)}</dd></div>)}
          <div className="qs-total"><dt>ยอดรวมทั้งสิ้น</dt><dd>{formatAmount(totals.total)} บาท</dd></div>
        </dl>
      </section>

      {quote.terms && (
        <section className="qs-terms">
          <p className="qs-label">เงื่อนไข</p>
          <p className="qs-pre">{quote.terms}</p>
        </section>
      )}

      <footer className="qs-sign">
        <div><span /><p>ผู้อนุมัติสั่งซื้อ</p><p className="qs-label">วันที่ ____ / ____ / ____</p></div>
        <div><span /><p>{seller || 'ผู้เสนอราคา'}</p><p className="qs-label">{seller ? 'ผู้เสนอราคา' : 'วันที่ ____ / ____ / ____'}</p></div>
      </footer>
    </article>
  );
});

export default QuoteSheet;
