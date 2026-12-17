/**
 * Hiển thị và nhận diện địa chỉ cửa hàng.
 *   npx tsx --test tests/shop-address.test.mts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatShopAddress, matchWard, shopLocation, stripAdministrative } from '@/lib/shop/address';

const WARDS = [
  { code: 18652, name: 'Phường Hà Huy Tập' },
  { code: 18073, name: 'Phường Thành Sen' },
  { code: 18685, name: 'Xã Cẩm Bình' },
];

test('không còn dấu phẩy lẻ khi thiếu phần nào', () => {
  assert.equal(formatShopAddress({ address_detail: '', ward_name: '' }), '');
  assert.equal(formatShopAddress({ address_detail: '', ward_name: 'Xã Cẩm Bình' }), 'Xã Cẩm Bình');
  assert.equal(formatShopAddress({ address_detail: 'Số 1 Trần Phú', ward_name: '' }), 'Số 1 Trần Phú');
  assert.equal(formatShopAddress({ address_detail: 'Số 1 Trần Phú', ward_name: 'Phường Thành Sen' }), 'Số 1 Trần Phú, Phường Thành Sen');
  assert.equal(formatShopAddress(null), '');
});

test('chi tiết đã ghi tên phường thì không lặp', () => {
  assert.equal(formatShopAddress({ address_detail: 'Số 1, phường Thành Sen', ward_name: 'Phường Thành Sen' }), 'Số 1, phường Thành Sen');
});

test('shopLocation: ưu tiên ngôn ngữ hiện tại → tiếng Việt → Address.detail', () => {
  const address = { detail: 'gốc', ward: { name: 'Xã Cẩm Bình' }, translations: [{ language_code: 'vi', detail: 'Thôn 1' }, { language_code: 'en', detail: 'Hamlet 1' }] };
  assert.equal(shopLocation(address, 'en').address_detail, 'Hamlet 1');
  assert.equal(shopLocation(address, 'ja').address_detail, 'Thôn 1');
  assert.equal(shopLocation({ detail: 'gốc', translations: [] }, 'vi').address_detail, 'gốc');
  assert.deepEqual(shopLocation(null, 'vi'), { address_detail: '', ward_name: '', map_url: null });
});

test('nhận ra phường/xã có tiền tố, không nhầm với tên đường', () => {
  const text = 'Số 475 đường Hà Huy Tập, phường Thành Sen, tỉnh Hà Tĩnh, TP Hà Tĩnh';
  assert.equal(matchWard(text, WARDS)?.code, 18073);
  assert.equal(matchWard('Thôn 3, xã Cẩm Bình, Cẩm Xuyên', WARDS)?.code, 18685);
  assert.equal(matchWard('a, TP Hà Tĩnh', WARDS), null);
  assert.equal(matchWard('', WARDS), null);
});

test('tách phần chi tiết trước tên phường', () => {
  assert.equal(stripAdministrative('Số 475 đường Hà Huy Tập, phường Thành Sen, tỉnh Hà Tĩnh', 'Phường Thành Sen'), 'Số 475 đường Hà Huy Tập');
  assert.equal(stripAdministrative('phường Thành Sen', 'Phường Thành Sen'), 'phường Thành Sen');
});
