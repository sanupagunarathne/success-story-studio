import {failure} from './common.mjs';
export const platforms=['youtube','instagram','facebook','tiktok'];
export function metadataFor(platform,p){
 if(!platforms.includes(platform)||typeof p.title!=='string'||typeof p.description!=='string')throw failure('INVALID_METADATA','Verified title and description required',409);
 const limits={youtube:[100,5000],instagram:[150,2200],facebook:[255,5000],tiktok:[150,2200]},[titleMax,descriptionMax]=limits[platform],hashtags=['#BeyondOrdinary','#SuccessStory',...(platform==='youtube'?['#Shorts']:[])];
 // Never truncate an approved factual sentence to satisfy a platform limit.
 const description=p.description+'\n\n'+hashtags.join(' ')+'\n\nOriginal conceptual animation; locally synthesized narration.';if(p.title.length>titleMax||description.length>descriptionMax)throw failure('METADATA_REVIEW_REQUIRED','Platform limits require an owner-reviewed metadata edit',409);
 return {platform,title:p.title,description,hashtags,language:'en',syntheticDisclosure:true,sourceURLs:p.sources||[],coverSupport:platform==='youtube'?'Official thumbnails.set supports Shorts; account permission and displayed cover require verification':'Confirm cover support during account connection',visibilityDefault:'private'};
}
