const imageFields = `..., asset->{_id, url, metadata{dimensions, lqip}}`;

const bodyProjection = `body[]{
  ...,
  _type == "image" => { ${imageFields} },
  _type == "figure" => { ..., image{ ${imageFields} } },
  markDefs[]{ ... }
}`;

const isPublished = `status == "published" && defined(slug.current) && publishedAt <= now()`;

export const essayListQuery = `*[_type == "essay" && ${isPublished}] | order(publishedAt desc){
  _id, title, "slug": slug.current, summary, publishedAt,
  "words": length(pt::text(body))
}`;

export const essaySlugsQuery = `*[_type == "essay" && ${isPublished}].slug.current`;

const essayFields = `
  _id, title, "slug": slug.current, summary, publishedAt, updatedAt, status, tags, canonicalUrl, toc,
  cover{ ${imageFields} },
  socialImage{ ${imageFields} },
  ${bodyProjection}
`;

export const essayBySlugQuery = `*[_type == "essay" && slug.current == $slug && ${isPublished}][0]{ ${essayFields} }`;

/** Draft previews: any status, drafts perspective chooses the newest version. */
export const previewEssayQuery = `*[_type == "essay" && slug.current == $slug][0]{ ${essayFields} }`;

export const aboutQuery = `*[_type == "about"][0]{ title, description, ${bodyProjection} }`;

export const settingsQuery = `*[_type == "siteSettings"][0]{
  title, description, authorName, intro, xUrl, linkedinUrl,
  defaultSocialImage{ ${imageFields} }
}`;
