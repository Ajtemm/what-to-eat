import { thumbUrl } from '@/lib/image-url';

describe('thumbUrl', () => {
  it('asks TheMealDB for its 350 px copy', () => {
    expect(thumbUrl('https://www.themealdb.com/images/media/meals/abc.jpg')).toBe('https://www.themealdb.com/images/media/meals/abc.jpg/medium');
  });
  it('asks Wikimedia for a narrower thumbnail and keeps the rest of the address', () => {
    expect(thumbUrl('https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/X.jpg/960px-X.jpg?utm_source=a')).toBe(
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/X.jpg/330px-X.jpg?utm_source=a',
    );
  });
  it('uses the small copy of a video frame', () => {
    expect(thumbUrl('https://i.ytimg.com/vi/A6gsKpWhxBo/maxres1.jpg')).toBe('https://i.ytimg.com/vi/A6gsKpWhxBo/mq1.jpg');
  });
  it('leaves other addresses alone', () => {
    for (const u of ['https://upload.wikimedia.org/wikipedia/commons/2/2a/C.jpg?x=1', 'file:///data/photo.jpg', 'https://example.com/a.jpg'])
      expect(thumbUrl(u)).toBe(u);
  });
});
