#include "pipeline.h"
#include "model_params.h"
#include <math.h>
namespace suaka {
Pipeline::Pipeline(){reset();} void Pipeline::reset(){n_=0; r_={false,false,0,0,0.5,0.5,"calibrating","collecting"};}
bool Pipeline::push(const Sample&s){ if(n_<6000)b_[n_++]=s; if(n_<6000)return false; float mean=0; for(size_t i=0;i<n_;++i)mean+=b_[i].ir; mean/=n_; int peaks=0; for(size_t i=1;i+1<n_;++i)if(b_[i].ir>b_[i-1].ir&&b_[i]>=b_[i+1]&&b_[i]>mean)peaks++; float hr=peaks/60.0f*60.0f; float z=(hr-hr)/HR_STD; float p=1.0f/(1.0f+expf(-(INTERCEPT+COEF_HR*z))); r_={peaks>=3,false,hr,0,p,p>0.5f?p:1-p,"running",peaks>=3?"":"peaks"}; n_=0; return true; }
Result Pipeline::result()const{return r_;}
}
