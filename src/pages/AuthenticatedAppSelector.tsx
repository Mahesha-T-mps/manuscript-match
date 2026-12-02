import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Lock } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import logo from "@/assets/s3 2.png";
import msxpertLogo from "@/assets/Msxpert.png";
import comparexpertLogo from "@/assets/CompareXpert_logo.png";

const AuthenticatedAppSelector = () => {
  const { user, navigateSecurely } = useAuth();
  const { toast } = useToast();

  // Add no-scroll class to body on mount, remove on unmount
  useEffect(() => {
    document.body.classList.add('no-scroll');
    return () => {
      document.body.classList.remove('no-scroll');
    };
  }, []);

  const handleScholarFinderClick = () => {
    navigateSecurely('/scholarfinder');
  };

  const handleMSXpertClick = () => {
    if (!user?.msxpertAccess && user?.role !== 'ADMIN') {
      toast({
        title: 'Access Denied',
        description: 'You do not have permission to access MSXpert. Please contact an administrator.',
        variant: 'destructive',
      });
      return;
    }
    
    navigateSecurely('/msxpert/app');
  };

  const handleCompareXpertClick = () => {
    if (!user?.comparexpertAccess && user?.role !== 'ADMIN') {
      toast({
        title: 'Access Denied',
        description: 'You do not have permission to access CompareXpert. Please contact an administrator.',
        variant: 'destructive',
      });
      return;
    }
    
    navigateSecurely('/comparexpert/app');
  };

  const canAccessMSXpert = user?.msxpertAccess || user?.role === 'ADMIN';
  const canAccessCompareXpert = user?.comparexpertAccess || user?.role === 'ADMIN';

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-academic-light py-20 px-4">
      <div className="w-full max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-2">Application Portal</h1>
          <p className="text-lg text-muted-foreground">Choose your application to continue</p>
        </div>

        {/* Application Cards */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          {/* ScholarFinder Card */}
          <Card className="hover:shadow-lg transition-shadow cursor-pointer" onClick={handleScholarFinderClick}>
            <CardHeader className="text-center pb-4">
              <div className="mx-auto mb-4 p-3 bg-primary/10 rounded-full w-fit">
                <img src={logo} alt="ScholarFinder Logo" className="w-8 h-8 object-contain" />
              </div>
              <CardTitle className="text-2xl">ScholarFinder</CardTitle>
              <CardDescription className="text-base">
                Academic manuscript and scholar matching platform
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Button size="lg" className="w-full">
                Access ScholarFinder
              </Button>
            </CardContent>
          </Card>

          {/* MSXpert Card */}
          <Card className={`hover:shadow-lg transition-shadow ${canAccessMSXpert ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`} 
                onClick={handleMSXpertClick}>
            <CardHeader className="text-center pb-4">
              <div className={`mx-auto mb-4 p-3 rounded-full w-fit ${
                canAccessMSXpert ? 'bg-secondary/10' : 'bg-gray-100'
              }`}>
                {canAccessMSXpert ? (
                  <img src={msxpertLogo} alt="MSXpert Logo" className="w-8 h-8 object-contain" />
                ) : (
                  <Lock className="w-8 h-8 text-gray-400" />
                )}
              </div>
              <CardTitle className="text-2xl flex items-center justify-center space-x-2">
                <span>MSXpert</span>
                {!canAccessMSXpert && <Lock className="w-5 h-5 text-gray-400" />}
              </CardTitle>
              <CardDescription className="text-base">
                {canAccessMSXpert 
                  ? 'Expert management and consultation platform'
                  : 'Access restricted - Contact administrator'
                }
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Button 
                size="lg" 
                className="w-full" 
                disabled={!canAccessMSXpert}
                variant={canAccessMSXpert ? "default" : "secondary"}
              >
                {canAccessMSXpert ? 'Access MSXpert' : 'Access Restricted'}
              </Button>
            </CardContent>
          </Card>

          {/* CompareXpert Card */}
          <Card className={`hover:shadow-lg transition-shadow ${canAccessCompareXpert ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`} 
                onClick={handleCompareXpertClick}>
            <CardHeader className="text-center pb-4">
              <div className={`mx-auto mb-4 p-3 rounded-full w-fit ${
                canAccessCompareXpert ? 'bg-primary/10' : 'bg-gray-100'
              }`}>
                {canAccessCompareXpert ? (
                  <img src={comparexpertLogo} alt="CompareXpert Logo" className="w-8 h-8 object-contain" />
                ) : (
                  <Lock className="w-8 h-8 text-gray-400" />
                )}
              </div>
              <CardTitle className="text-2xl flex items-center justify-center space-x-2">
                <span>CompareXpert</span>
                {!canAccessCompareXpert && <Lock className="w-5 h-5 text-gray-400" />}
              </CardTitle>
              <CardDescription className="text-base">
                {canAccessCompareXpert 
                  ? 'Comparative analysis and evaluation platform'
                  : 'Access restricted - Contact administrator'
                }
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Button 
                size="lg" 
                className="w-full" 
                disabled={!canAccessCompareXpert}
                variant={canAccessCompareXpert ? "default" : "secondary"}
              >
                {canAccessCompareXpert ? 'Access CompareXpert' : 'Access Restricted'}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default AuthenticatedAppSelector;